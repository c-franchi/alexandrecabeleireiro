-- Aplicar pelo Lovable antes de publicar a interface. Não reprocessa atendimentos.
BEGIN;
CREATE OR REPLACE FUNCTION public.salon_attendance_extras(_user uuid, _id text, _action text, _payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  booking public.bookings%ROWTYPE;
  product public.products%ROWTYPE;
  material public.supplies%ROWTYPE;
  selected_plan text;
  prior jsonb; requested jsonb; new_items jsonb := '[]'::jsonb;
  old_line jsonb; new_line jsonb; snapshot jsonb;
  reserved_cents integer; variable boolean; service_value integer;
  extra_total bigint := 0; charge integer; cost bigint; unit_price integer;
  qty_old integer; qty_new integer; delta integer; balance integer; recipe_qty bigint;
  kind text; line_id text; label text; unit_label text;
  move_id text; action_time text := now()::text; price_version text;
BEGIN
  IF NOT coalesce(public.has_role(_user,'admin'),false) THEN
    RAISE EXCEPTION 'Acesso restrito à gestão.' USING ERRCODE='42501';
  END IF;
  SELECT trim(both '"' from value) INTO selected_plan FROM public.settings WHERE key='plan';
  IF selected_plan IS NULL OR selected_plan NOT IN ('agenda','gestao','premium') THEN
    SELECT value::jsonb->>'plan' INTO selected_plan FROM public.settings WHERE key='installation_license';
  END IF;
  IF coalesce(selected_plan,'agenda') NOT IN ('gestao','premium') THEN
    RAISE EXCEPTION 'O controle de extras e estoque não está disponível no plano.' USING ERRCODE='42501';
  END IF;
  IF _action='catalog' THEN
    RETURN jsonb_build_object(
      'products',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'stock',stock,'unit_cents',price_cents) ORDER BY name)
        FROM public.products WHERE active=1),'[]'::jsonb),
      'supplies',CASE WHEN selected_plan='premium' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'stock_milli',stock_milli,'unit',unit) ORDER BY name)
        FROM public.supplies),'[]'::jsonb) ELSE '[]'::jsonb END
    );
  END IF;
  IF _action<>'save' THEN RAISE EXCEPTION 'Operação inválida.' USING ERRCODE='22023'; END IF;
  SELECT * INTO booking FROM public.bookings
    WHERE id=_id AND professional_id='00000000-0000-0000-0000-000000000000' FOR UPDATE;
  IF NOT FOUND OR booking.status='CANCELLED' OR booking.payment_method<>'IN_PERSON' OR booking.payment_status='PAID' THEN
    RAISE EXCEPTION 'Atendimento inexistente, cancelado ou com pagamento bloqueado.' USING ERRCODE='22023';
  END IF;
  IF selected_plan='premium' AND EXISTS(SELECT 1 FROM public.service_completions WHERE booking_id=_id AND voided_at IS NULL) THEN
    RAISE EXCEPTION 'Estorne a conclusão antes de alterar o atendimento.' USING ERRCODE='22023';
  END IF;
  price_version := _payload->>'next_version';
  IF price_version IS NULL OR price_version !~ '^[a-f0-9-]{36}$' THEN
    RAISE EXCEPTION 'Atualize a agenda antes de salvar.' USING ERRCODE='22023';
  END IF;
  IF booking.attendance_pricing->>'version'=price_version THEN RETURN jsonb_build_object('ok',true); END IF;
  IF booking.attendance_pricing->>'version' IS DISTINCT FROM _payload->>'version' THEN
    RAISE EXCEPTION 'O atendimento mudou em outra tela. Atualize a agenda.' USING ERRCODE='22023';
  END IF;
  requested := _payload->'items';
  IF requested IS NULL OR jsonb_typeof(requested)<>'array' OR jsonb_array_length(requested)>30 THEN
    RAISE EXCEPTION 'Informe até 30 itens no atendimento.' USING ERRCODE='22023';
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(requested) x
    WHERE coalesce(x->>'kind','') NOT IN ('product','supply','service')
      OR (x->>'kind' IN ('product','supply') AND (coalesce(x->>'id','')='' OR length(x->>'id')>150
        OR coalesce(x->>'quantity','') !~ '^[1-9][0-9]{0,7}$'))
      OR (x->>'kind'='product' AND coalesce(x->>'unit_cents','') !~ '^[0-9]{1,8}$')
      OR (x->>'kind'='service' AND (length(trim(coalesce(x->>'label',''))) NOT BETWEEN 2 AND 120
        OR coalesce(x->>'cents','') !~ '^[1-9][0-9]{0,7}$'))) THEN
    RAISE EXCEPTION 'Confira os produtos, quantidades e serviços avulsos.' USING ERRCODE='22023';
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(requested) x WHERE x->>'kind' IN ('product','supply')
    GROUP BY x->>'kind',x->>'id' HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Some a quantidade de cada item de estoque em uma única linha.' USING ERRCODE='22023';
  END IF;
  prior := coalesce(booking.attendance_pricing->'items','[]'::jsonb);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(prior||requested) x WHERE x->>'kind'='supply') AND selected_plan<>'premium' THEN
    RAISE EXCEPTION 'O consumo de insumos exige plano Premium.' USING ERRCODE='42501';
  END IF;
  reserved_cents := coalesce((booking.attendance_pricing->>'reserved_cents')::integer,booking.price_cents);
  variable := coalesce((booking.attendance_pricing->>'reserved_variable')::boolean,booking.price_variable<>0);
  IF variable AND coalesce(_payload->>'service_cents','') !~ '^[1-9][0-9]{0,7}$' THEN
    RAISE EXCEPTION 'Informe o valor combinado para o serviço.' USING ERRCODE='22023';
  END IF;
  service_value := CASE WHEN variable THEN (_payload->>'service_cents')::integer ELSE reserved_cents END;
  IF service_value NOT BETWEEN 1 AND 10000000 THEN
    RAISE EXCEPTION 'Valor do serviço inválido.' USING ERRCODE='22023';
  END IF;
  FOR new_line IN SELECT value FROM jsonb_array_elements(requested) WHERE value->>'kind'='service' LOOP
    charge := (new_line->>'cents')::integer;
    extra_total := extra_total+charge;
    new_items := new_items||jsonb_build_array(jsonb_build_object('kind','service','label',trim(new_line->>'label'),'quantity',1,'cents',charge,'cost_cents',0));
  END LOOP;
  -- Lock stock rows in a consistent order. A failed quantity or price rolls back all movements and price changes.
  FOR kind,line_id IN
    SELECT DISTINCT x->>'kind',x->>'id' FROM jsonb_array_elements(prior||requested) x
    WHERE x->>'kind' IN ('product','supply') ORDER BY 1,2
  LOOP
    SELECT x INTO old_line FROM jsonb_array_elements(prior) x WHERE x->>'kind'=kind AND x->>'id'=line_id;
    SELECT x INTO new_line FROM jsonb_array_elements(requested) x WHERE x->>'kind'=kind AND x->>'id'=line_id;
    qty_old := coalesce((old_line->>'quantity')::integer,0);
    qty_new := coalesce((new_line->>'quantity')::integer,0);
    delta := qty_new-qty_old; charge := 0; unit_price := 0;
    move_id := gen_random_uuid()::text;
    IF kind='product' THEN
      SELECT * INTO product FROM public.products WHERE id::text=line_id FOR UPDATE;
      IF NOT FOUND OR (delta>0 AND product.active<>1) THEN
        RAISE EXCEPTION 'Um produto não está disponível para consumo.' USING ERRCODE='22023';
      END IF;
      label := product.name; unit_label := 'un';
      IF qty_new>100000 OR (delta>0 AND product.stock<delta) THEN
        RAISE EXCEPTION 'Estoque insuficiente para %.',product.name USING ERRCODE='22023';
      END IF;
      unit_price := coalesce((old_line->>'unit_cents')::integer,product.price_cents);
      IF qty_new>0 AND (new_line->>'unit_cents')::integer<>unit_price THEN
        RAISE EXCEPTION 'O preço de % mudou. Reabra o atendimento.',product.name USING ERRCODE='22023';
      END IF;
      IF unit_price::bigint*qty_new>10000000 THEN
        RAISE EXCEPTION 'O valor do produto ultrapassa o limite do atendimento.' USING ERRCODE='22023';
      END IF;
      charge := unit_price*qty_new;
      balance := product.stock;
      cost := CASE WHEN delta>=0 THEN coalesce((old_line->>'cost_cents')::bigint,0)+delta::bigint*product.unit_cost_cents
                   ELSE round(coalesce((old_line->>'cost_cents')::numeric,0)*qty_new/nullif(qty_old,0))::bigint END;
      IF delta<>0 THEN
        PERFORM public.salon_inventory(_user,product.id::text,'ADJUST',balance-delta,product.unit_cost_cents,'Extra do atendimento '||_id,move_id);
        IF (SELECT stock FROM public.products WHERE id=product.id) IS DISTINCT FROM (balance-delta) THEN
          RAISE EXCEPTION 'Não foi possível confirmar a baixa do produto.' USING ERRCODE='22023';
        END IF;
      END IF;
    ELSE
      SELECT * INTO material FROM public.supplies WHERE id::text=line_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Insumo não encontrado.' USING ERRCODE='22023'; END IF;
      label := material.name; unit_label := material.unit;
      SELECT coalesce(sum(quantity_milli),0) INTO recipe_qty FROM public.service_supplies WHERE service_id=booking.service_id AND supply_id=line_id;
      IF delta>0 AND material.stock_milli<delta+recipe_qty THEN
        RAISE EXCEPTION 'Saldo insuficiente de % para o extra e o consumo previsto do serviço.',material.name USING ERRCODE='22023';
      END IF;
      cost := CASE WHEN delta>=0 THEN coalesce((old_line->>'cost_cents')::bigint,0)+round(delta::numeric*material.unit_cost_cents/1000)::bigint
                   ELSE round(coalesce((old_line->>'cost_cents')::numeric,0)*qty_new/nullif(qty_old,0))::bigint END;
      IF delta<>0 THEN
        PERFORM public.salon_supply_action(_user,jsonb_build_object(
          'action','move','confirm',false,'id',move_id,'supply_id',material.id,'kind',CASE WHEN delta>0 THEN 'ADJUST_OUT' ELSE 'ADJUST_IN' END,
          'quantity',(abs(delta)::numeric/1000)::text,'cost',(material.unit_cost_cents::numeric/100)::text,'note','Insumo extra do atendimento '||_id));
        IF (SELECT stock_milli FROM public.supplies WHERE id=material.id) IS DISTINCT FROM (material.stock_milli-delta) THEN
          RAISE EXCEPTION 'Não foi possível confirmar a baixa do insumo.' USING ERRCODE='22023';
        END IF;
      END IF;
    END IF;
    IF qty_new>0 THEN
      extra_total := extra_total+charge;
      new_items := new_items||jsonb_build_array(jsonb_build_object('kind',kind,'id',line_id,'label',coalesce(old_line->>'label',label),'unit',unit_label,
        'quantity',qty_new,'unit_cents',unit_price,'cents',charge,'cost_cents',cost));
    END IF;
  END LOOP;
  IF service_value+extra_total>10000000 THEN RAISE EXCEPTION 'Total do atendimento acima do limite.' USING ERRCODE='22023'; END IF;
  snapshot := jsonb_build_object('version',price_version,'reserved_cents',reserved_cents,'reserved_variable',variable,
    'service_cents',service_value,'extra_cents',extra_total,'extra_note','', 'items',new_items, 'recorded_at',action_time);
  UPDATE public.bookings SET price_cents=(service_value+extra_total)::integer,price_variable=0,attendance_pricing=snapshot WHERE id=_id;
  RETURN jsonb_build_object('ok',true);
END;
$$;
REVOKE ALL ON FUNCTION public.salon_attendance_extras(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.salon_attendance_extras(uuid,text,text,jsonb) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
