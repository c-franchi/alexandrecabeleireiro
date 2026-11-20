CREATE FUNCTION public.current_plan() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce((SELECT CASE WHEN trim(both '"' from value) IN ('agenda','gestao','premium') THEN trim(both '"' from value) END FROM public.settings WHERE key='plan'),'premium')
$$;
CREATE FUNCTION public.plan_allows(_module text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE public.current_plan()
    WHEN 'premium' THEN true
    WHEN 'gestao' THEN _module IN ('agenda','chat','portfolio','financeiro','loja','estoque')
    ELSE _module IN ('agenda','chat','portfolio') END
$$;
CREATE FUNCTION public.enforce_plan_module() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.plan_allows(TG_ARGV[0]) THEN
    RAISE EXCEPTION 'Recurso fora do plano contratado (%).', TG_ARGV[0] USING ERRCODE='42501';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.products FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.product_images FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.product_orders FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.product_order_items FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.product_sales FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_loja BEFORE INSERT OR UPDATE OR DELETE ON public.product_sale_items FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('loja');
CREATE TRIGGER plan_estoque BEFORE INSERT OR UPDATE OR DELETE ON public.inventory_operations FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('estoque');
CREATE TRIGGER plan_estoque BEFORE INSERT OR UPDATE OR DELETE ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('estoque');
CREATE TRIGGER plan_financeiro BEFORE INSERT OR UPDATE OR DELETE ON public.cash_entries FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('financeiro');
CREATE TRIGGER plan_insumos BEFORE INSERT OR UPDATE OR DELETE ON public.supplies FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('insumos');
CREATE TRIGGER plan_insumos BEFORE INSERT OR UPDATE OR DELETE ON public.supply_movements FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('insumos');
CREATE TRIGGER plan_insumos BEFORE INSERT OR UPDATE OR DELETE ON public.service_supplies FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('insumos');
CREATE TRIGGER plan_insumos BEFORE INSERT OR UPDATE OR DELETE ON public.service_completions FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module('insumos');
DROP POLICY public_settings ON public.settings;
CREATE POLICY public_settings ON public.settings FOR SELECT TO anon,authenticated USING(key IN ('schedule','booking_rules','closed_interval','barber_profile','installation_brand','installation_license','pix','plan'));