-- ============================================================================
-- Alexandre Cabeleireiro — Consolidated Supabase Full Migration + Seed
-- Project: mbabbpkcmcivbvpdidlx (São Paulo)
-- ============================================================================
-- Includes:
--   1. Base migrations 0000..0006 from git commit ee0da24d7aebce2251014bab366ed310e05caad8~1
--   2. Current migrations 0000..0002 from drizzle/migrations/
--   3. Storage buckets (salon-media public, salon-receipts private) + public read policy
--   4. Updated admin auto-grant triggers (neifranchi@gmail.com, alexmouramark03@gmail.com, alexandrecabeleireirosite@gmail.com)
--   5. Seed data migrated from Lovable (settings, 9 active services, booking + booked_slots)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0000_import_salon_schema.sql
-- ----------------------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.user_roles(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade not null,role public.app_role not null,unique(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_roles ON public.user_roles FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)$$;
CREATE TABLE public.profiles(id uuid primary key references auth.users(id) on delete cascade,original_sub text unique,email text not null,name text not null default '',phone text,created_at timestamptz not null default now());
GRANT SELECT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profile_read ON public.profiles FOR SELECT TO authenticated USING(id=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY profile_update ON public.profiles FOR UPDATE TO authenticated USING(id=auth.uid()) WITH CHECK(id=auth.uid());
CREATE FUNCTION public.salon_auth_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN INSERT INTO public.profiles(id,email,name) VALUES(new.id,new.email,coalesce(new.raw_user_meta_data->>'name',new.raw_user_meta_data->>'full_name','')) ON CONFLICT(id) DO UPDATE SET email=excluded.email; IF new.email_confirmed_at IS NOT NULL AND lower(new.email) IN ('neifranchi@gmail.com','eric.cabeleireiro@gmail.com') THEN INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'admin') ON CONFLICT DO NOTHING; END IF; RETURN new; END$$;
CREATE TRIGGER salon_auth_profile AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.salon_auth_profile();
CREATE TABLE public.services(id text primary key,name text not null,icon text,description text,duration_min integer not null,interleaved_blocks text,price_cents integer not null,price_variable integer not null default 0,allow_in_person_payment integer not null default 1,active integer not null default 1);
GRANT SELECT ON public.services TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.services TO authenticated; GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY active_services ON public.services FOR SELECT TO anon,authenticated USING(active=1);
CREATE POLICY admin_services ON public.services FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.settings(key text primary key,value text not null);
GRANT SELECT ON public.settings TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.settings TO authenticated; GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_settings ON public.settings FOR SELECT TO anon,authenticated USING(key IN ('schedule','booking_rules','closed_interval','barber_profile','installation_brand','installation_license','pix'));
CREATE POLICY admin_settings ON public.settings FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.bookings(id text primary key,service_id text not null references public.services(id),user_sub uuid,name text not null,phone text not null,date text not null,time text not null,status text not null default 'CONFIRMED',price_cents integer not null default 0,price_variable integer not null default 0,payment_method text not null default 'IN_PERSON',payment_status text not null default 'PENDING',receipt_key text,created_at text not null,cancelled_at text);
GRANT SELECT ON public.bookings TO authenticated; GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_bookings ON public.bookings FOR SELECT TO authenticated USING(user_sub=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE TABLE public.booked_slots(booking_id text not null references public.bookings(id) on delete cascade,date text not null,slot text not null,primary key(date,slot));
GRANT ALL ON public.booked_slots TO service_role; ALTER TABLE public.booked_slots ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.blocked_slots(date text not null,slot text not null,reason text,primary key(date,slot));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.blocked_slots TO authenticated; GRANT ALL ON public.blocked_slots TO service_role; ALTER TABLE public.blocked_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_blocks ON public.blocked_slots FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.portfolio(id text primary key,title text not null,category text not null default '',alt_text text not null default '',image_key text not null,active integer not null default 1,sort_order integer not null default 0);
GRANT SELECT ON public.portfolio TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.portfolio TO authenticated; GRANT ALL ON public.portfolio TO service_role; ALTER TABLE public.portfolio ENABLE ROW LEVEL SECURITY;
CREATE POLICY active_portfolio ON public.portfolio FOR SELECT TO anon,authenticated USING(active=1);
CREATE POLICY admin_portfolio ON public.portfolio FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.messages(id text primary key,user_sub uuid not null,sender text not null,body text not null,created_at text not null);
GRANT SELECT,INSERT ON public.messages TO authenticated; GRANT ALL ON public.messages TO service_role; ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_messages ON public.messages FOR SELECT TO authenticated USING(user_sub=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY write_messages ON public.messages FOR INSERT TO authenticated WITH CHECK((user_sub=auth.uid() AND sender='CLIENT') OR public.has_role(auth.uid(),'admin'));
CREATE TABLE public.products(id text primary key,name text not null,description text not null default '',price_cents integer not null,stock integer not null default 0,minimum_stock integer not null default 0,unit_cost_cents integer not null default 0,inventory_request_key text,allow_preorder integer not null default 0,image_key text,active integer not null default 1,created_at text not null,updated_at text not null);
GRANT SELECT ON public.products TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.products TO authenticated; GRANT ALL ON public.products TO service_role; ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY active_products ON public.products FOR SELECT TO anon,authenticated USING(active=1);
CREATE POLICY admin_products ON public.products FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.product_images(id text primary key,product_id text references public.products(id) on delete cascade,image_key text not null,sort_order integer not null default 0);
GRANT SELECT ON public.product_images TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.product_images TO authenticated; GRANT ALL ON public.product_images TO service_role; ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_product_images ON public.product_images FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.products WHERE products.id=product_id AND active=1));
CREATE POLICY admin_product_images ON public.product_images FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
DO $$DECLARE t text;def text; BEGIN FOR t,def IN SELECT * FROM (VALUES
('owner_notifications','id text primary key,kind text not null,title text not null,body text not null,link text not null,created_at text not null,read_at text,email_status text not null default ''PENDING'',email_attempts integer not null default 0,last_attempt_at text,email_error text,email_provider_id text'),
('push_subscriptions','endpoint text primary key,user_sub uuid not null,p256dh text not null,auth text not null,created_at text not null'),
('push_deliveries','id text primary key,endpoint text not null,created_at text not null'),
('product_orders','id text primary key,request_key text unique not null,user_sub uuid not null,booking_id text not null references public.bookings(id),status text not null default ''PENDING'',payment_status text not null default ''DUE_AT_APPOINTMENT'',total_cents integer not null,created_at text not null,updated_at text not null'),
('product_order_items','id text primary key,order_id text not null references public.product_orders(id) on delete cascade,product_id text not null references public.products(id),product_name text not null,unit_price_cents integer not null,quantity integer not null,is_preorder integer not null default 0'),
('product_sales','id text primary key,request_key text unique not null,user_sub uuid,customer_name text not null,customer_email text not null,customer_phone text not null,status text not null default ''PENDING'',payment_method text not null,payment_status text not null,total_cents integer not null,pickup_method text not null default ''IN_STORE'',created_at text not null,updated_at text not null,receipt_key text'),
('product_sale_items','id text primary key,sale_id text not null references public.product_sales(id) on delete cascade,product_id text not null references public.products(id),product_name text not null,unit_price_cents integer not null,quantity integer not null,is_preorder integer not null default 0'),
('inventory_operations','request_key text primary key,product_id text not null references public.products(id),kind text not null,quantity integer not null,unit_cost_cents integer not null,note text not null,actor_sub uuid not null,payload text not null,applied integer not null default 0,created_at text not null'),
('stock_movements','id text primary key,product_id text not null references public.products(id),request_key text unique,kind text not null,quantity_delta integer not null,stock_before integer not null,stock_after integer not null,unit_cost_cents integer not null,note text not null,actor_sub uuid,created_at text not null'),
('supplies','id text primary key,name text not null,unit text not null,stock_milli integer not null default 0,unit_cost_cents integer not null default 0,minimum_milli integer not null default 0,updated_at text not null'),
('service_supplies','id text primary key,service_id text not null references public.services(id),supply_id text not null references public.supplies(id),quantity_milli integer not null,unique(service_id,supply_id)'),
('service_completions','id text primary key,booking_id text not null references public.bookings(id),revenue_cents integer not null,created_at text not null,actor uuid not null,voided_at text,void_reason text'),
('supply_movements','id text primary key,supply_id text not null references public.supplies(id),completion_id text references public.service_completions(id),quantity_milli integer not null,unit_cost_cents integer not null,kind text not null,note text not null,actor uuid not null,created_at text not null'),
('cash_entries','id text primary key,kind text not null,amount_cents integer not null,date text not null,category text not null,note text not null,source_key text unique,actor uuid not null,created_at text not null,voided_at text,void_reason text')
) AS tables(name,definition) LOOP EXECUTE format('CREATE TABLE public.%I(%s)',t,def); EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t); EXECUTE format('GRANT ALL ON public.%I TO service_role',t); EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('CREATE POLICY admin_access ON public.%I FOR ALL TO authenticated USING(public.has_role(auth.uid(),''admin'')) WITH CHECK(public.has_role(auth.uid(),''admin''))',t); END LOOP; END$$;
CREATE POLICY own_sales ON public.product_sales FOR SELECT TO authenticated USING(user_sub=auth.uid());
CREATE POLICY own_orders ON public.product_orders FOR SELECT TO authenticated USING(user_sub=auth.uid());
CREATE POLICY own_sale_items ON public.product_sale_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.product_sales WHERE product_sales.id=sale_id AND user_sub=auth.uid()));
CREATE POLICY own_order_items ON public.product_order_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.product_orders WHERE product_orders.id=order_id AND user_sub=auth.uid()));
CREATE POLICY own_push ON public.push_subscriptions FOR ALL TO authenticated USING(user_sub=auth.uid()) WITH CHECK(user_sub=auth.uid());
CREATE INDEX bookings_owner_date ON public.bookings(user_sub,date);
CREATE INDEX messages_owner_created ON public.messages(user_sub,created_at);
CREATE FUNCTION public.salon_occupancy(_date text) RETURNS TABLE(slot text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$SELECT slot FROM public.booked_slots WHERE date=_date UNION SELECT slot FROM public.blocked_slots WHERE date=_date$$;
REVOKE ALL ON FUNCTION public.salon_occupancy(text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.salon_occupancy(text) TO anon,authenticated;
CREATE FUNCTION public.salon_reserve(_service text,_date text,_time text,_name text,_phone text,_method text,_slots text[]) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE s public.services;bid text:=gen_random_uuid()::text; BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF; SELECT * INTO s FROM public.services WHERE id=_service AND active=1; IF s.id IS NULL THEN RAISE EXCEPTION 'Service unavailable'; END IF; IF _method NOT IN ('PIX','IN_PERSON') OR (s.price_variable=1 AND _method='PIX') OR (s.allow_in_person_payment=0 AND _method='IN_PERSON') THEN RAISE EXCEPTION 'Invalid payment'; END IF; IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Time blocked'; END IF; INSERT INTO public.bookings(id,service_id,user_sub,date,time,name,phone,price_cents,price_variable,payment_method,payment_status,created_at) VALUES(bid,s.id,auth.uid(),_date,_time,_name,_phone,s.price_cents,s.price_variable,_method,CASE WHEN _method='PIX' THEN 'AWAITING_PAYMENT' ELSE 'PENDING' END,now()::text); INSERT INTO public.booked_slots(booking_id,date,slot) SELECT bid,_date,unnest(_slots); UPDATE public.profiles SET name=_name,phone=_phone WHERE id=auth.uid(); INSERT INTO public.owner_notifications(id,kind,title,body,link,created_at) VALUES(gen_random_uuid()::text,'BOOKING','Novo agendamento',_name||' · '||s.name||' · '||_date||' '||_time,'/admin/agenda?date='||_date,now()::text); RETURN bid; END$$;
REVOKE ALL ON FUNCTION public.salon_reserve(text,text,text,text,text,text,text[]) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.salon_reserve(text,text,text,text,text,text,text[]) TO service_role;
CREATE FUNCTION public.salon_cancel(_id text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN IF NOT EXISTS(SELECT 1 FROM public.bookings WHERE id=_id AND (user_sub=auth.uid() OR public.has_role(auth.uid(),'admin'))) THEN RAISE EXCEPTION 'Forbidden'; END IF; UPDATE public.bookings SET status='CANCELLED',cancelled_at=now()::text WHERE id=_id; DELETE FROM public.booked_slots WHERE booking_id=_id; END$$;
REVOKE ALL ON FUNCTION public.salon_cancel(text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.salon_cancel(text) TO service_role;

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0001_salon_transaction_boundaries.sql
-- ----------------------------------------------------------------------------
CREATE FUNCTION public.salon_create_booking(_user uuid,_service text,_date text,_time text,_name text,_phone text,_method text,_slots text[]) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE s public.services;bid text:=gen_random_uuid()::text;BEGIN IF _user IS NULL THEN RAISE EXCEPTION 'Sign in required';END IF;SELECT * INTO s FROM public.services WHERE id=_service AND active=1;IF s.id IS NULL THEN RAISE EXCEPTION 'Service unavailable';END IF;IF _method NOT IN ('PIX','IN_PERSON') OR (s.price_variable=1 AND _method='PIX') OR (s.allow_in_person_payment=0 AND _method='IN_PERSON') THEN RAISE EXCEPTION 'Invalid payment';END IF;IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Time blocked';END IF;INSERT INTO public.bookings(id,service_id,user_sub,date,time,name,phone,price_cents,price_variable,payment_method,payment_status,created_at) VALUES(bid,s.id,_user,_date,_time,_name,_phone,s.price_cents,s.price_variable,_method,CASE WHEN _method='PIX' THEN 'AWAITING_PAYMENT' ELSE 'PENDING' END,now()::text);INSERT INTO public.booked_slots(booking_id,date,slot) SELECT bid,_date,unnest(_slots);UPDATE public.profiles SET name=_name,phone=_phone WHERE id=_user;INSERT INTO public.owner_notifications(id,kind,title,body,link,created_at) VALUES(gen_random_uuid()::text,'BOOKING','Novo agendamento',_name||' · '||s.name||' · '||_date||' '||_time,'/admin/agenda?date='||_date,now()::text);RETURN bid;END$$;
REVOKE ALL ON FUNCTION public.salon_create_booking(uuid,text,text,text,text,text,text,text[]) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.salon_create_booking(uuid,text,text,text,text,text,text,text[]) TO service_role;
CREATE FUNCTION public.salon_change_booking(_id text,_user uuid,_action text,_date text DEFAULT NULL,_time text DEFAULT NULL,_slots text[] DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN IF NOT EXISTS(SELECT 1 FROM public.bookings WHERE id=_id AND (user_sub=_user OR public.has_role(_user,'admin'))) THEN RAISE EXCEPTION 'Forbidden';END IF;IF _action='cancel' THEN UPDATE public.bookings SET status='CANCELLED',cancelled_at=now()::text WHERE id=_id;DELETE FROM public.booked_slots WHERE booking_id=_id;ELSIF _action='reschedule' THEN IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Time blocked';END IF;DELETE FROM public.booked_slots WHERE booking_id=_id;UPDATE public.bookings SET date=_date,time=_time WHERE id=_id;INSERT INTO public.booked_slots(booking_id,date,slot) SELECT _id,_date,unnest(_slots);ELSE RAISE EXCEPTION 'Invalid action';END IF;END$$;
REVOKE ALL ON FUNCTION public.salon_change_booking(text,uuid,text,text,text,text[]) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_change_booking(text,uuid,text,text,text,text[]) TO service_role;
CREATE FUNCTION public.salon_inventory(_user uuid,_product text,_kind text,_quantity integer,_cost integer,_note text,_request text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE p public.products;delta integer;BEGIN IF NOT public.has_role(_user,'admin') THEN RAISE EXCEPTION 'Forbidden';END IF;IF EXISTS(SELECT 1 FROM public.stock_movements WHERE request_key=_request) THEN RETURN;END IF;SELECT * INTO p FROM public.products WHERE id=_product FOR UPDATE;IF p.id IS NULL THEN RAISE EXCEPTION 'Product unavailable';END IF;delta:=CASE WHEN _kind='ENTRY' THEN _quantity WHEN _kind='ADJUST' THEN _quantity-p.stock ELSE -_quantity END;IF p.stock+delta<0 THEN RAISE EXCEPTION 'Insufficient stock';END IF;UPDATE public.products SET stock=stock+delta,unit_cost_cents=CASE WHEN _kind='ENTRY' THEN _cost ELSE unit_cost_cents END,updated_at=now()::text WHERE id=_product;INSERT INTO public.stock_movements(id,product_id,request_key,kind,quantity_delta,stock_before,stock_after,unit_cost_cents,note,actor_sub,created_at) VALUES(gen_random_uuid()::text,_product,_request,_kind,delta,p.stock,p.stock+delta,_cost,_note,_user,now()::text);END$$;
REVOKE ALL ON FUNCTION public.salon_inventory(uuid,text,text,integer,integer,text,text) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_inventory(uuid,text,text,integer,integer,text,text) TO service_role;
CREATE FUNCTION public.salon_expire_pix() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN DELETE FROM public.booked_slots WHERE booking_id IN (SELECT id FROM public.bookings WHERE payment_status='AWAITING_PAYMENT' AND created_at::timestamptz<now()-interval '15 minutes' AND status<>'CANCELLED');UPDATE public.bookings SET status='CANCELLED',cancelled_at=now()::text WHERE payment_status='AWAITING_PAYMENT' AND created_at::timestamptz<now()-interval '15 minutes' AND status<>'CANCELLED';END$$;
REVOKE ALL ON FUNCTION public.salon_expire_pix() FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_expire_pix() TO service_role;

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0002_salon_checkout_storage.sql
-- ----------------------------------------------------------------------------
CREATE POLICY own_receipts_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='salon-receipts' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.has_role(auth.uid(),'admin')));
CREATE POLICY own_receipts_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='salon-receipts' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE POLICY admin_salon_media ON storage.objects FOR ALL TO authenticated USING(bucket_id='salon-media' AND public.has_role(auth.uid(),'admin')) WITH CHECK(bucket_id='salon-media' AND public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.salon_checkout(_user uuid,_request text,_name text,_email text,_phone text,_method text,_items jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE pid text:=gen_random_uuid()::text;p public.products;r record;total integer:=0;preorder integer;prior public.product_sales;BEGIN IF _method NOT IN ('PIX','PICKUP') OR jsonb_array_length(_items)<1 OR jsonb_array_length(_items)>20 THEN RAISE EXCEPTION 'Invalid order';END IF;SELECT * INTO prior FROM public.product_sales WHERE request_key=_request;IF prior.id IS NOT NULL THEN IF prior.customer_email<>_email OR prior.user_sub IS DISTINCT FROM _user THEN RAISE EXCEPTION 'Request already used';END IF;RETURN jsonb_build_object('id',prior.id,'total_cents',prior.total_cents,'payment_method',prior.payment_method,'payment_status',prior.payment_status,'duplicate',true);END IF;FOR r IN SELECT value->>'product_id' AS product_id,(value->>'quantity')::integer AS quantity FROM jsonb_array_elements(_items) ORDER BY value->>'product_id' LOOP IF r.quantity<1 OR r.quantity>20 THEN RAISE EXCEPTION 'Invalid quantity';END IF;SELECT * INTO p FROM public.products WHERE id=r.product_id AND active=1 FOR UPDATE;IF p.id IS NULL OR (p.stock<r.quantity AND NOT(p.stock=0 AND p.allow_preorder=1)) THEN RAISE EXCEPTION 'Insufficient stock';END IF;total:=total+p.price_cents*r.quantity;END LOOP;INSERT INTO public.product_sales(id,request_key,user_sub,customer_name,customer_email,customer_phone,payment_method,payment_status,total_cents,created_at,updated_at) VALUES(pid,_request,_user,_name,_email,_phone,_method,CASE WHEN _method='PIX' THEN 'AWAITING_PIX' ELSE 'DUE_AT_PICKUP' END,total,now()::text,now()::text);FOR r IN SELECT value->>'product_id' AS product_id,(value->>'quantity')::integer AS quantity FROM jsonb_array_elements(_items) ORDER BY value->>'product_id' LOOP SELECT * INTO p FROM public.products WHERE id=r.product_id FOR UPDATE;preorder:=CASE WHEN p.stock=0 AND p.allow_preorder=1 THEN 1 ELSE 0 END;IF preorder=0 THEN UPDATE public.products SET stock=stock-r.quantity,updated_at=now()::text WHERE id=p.id;END IF;INSERT INTO public.product_sale_items(id,sale_id,product_id,product_name,unit_price_cents,quantity,is_preorder) VALUES(gen_random_uuid()::text,pid,p.id,p.name,p.price_cents,r.quantity,preorder);END LOOP;INSERT INTO public.owner_notifications(id,kind,title,body,link,created_at) VALUES(gen_random_uuid()::text,'STORE','Novo pedido na loja',_name||' · pedido '||pid,'/admin/loja',now()::text);RETURN jsonb_build_object('id',pid,'total_cents',total,'payment_method',_method,'payment_status',CASE WHEN _method='PIX' THEN 'AWAITING_PIX' ELSE 'DUE_AT_PICKUP' END);END$$;
REVOKE ALL ON FUNCTION public.salon_checkout(uuid,text,text,text,text,text,jsonb) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_checkout(uuid,text,text,text,text,text,jsonb) TO service_role;

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0003_salon_materials_transactions.sql
-- ----------------------------------------------------------------------------
CREATE FUNCTION public.salon_supply_action(_user uuid,_body jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE action text:=_body->>'action';sid text;cid text;amount integer;cost integer;k text;r record;s public.supplies;b public.bookings;c public.service_completions;BEGIN IF NOT public.has_role(_user,'admin') THEN RAISE EXCEPTION 'Forbidden';END IF;IF action='move' THEN sid:=_body->>'supply_id';amount:=round(replace(_body->>'quantity',',','.')::numeric*1000);cost:=round(replace(_body->>'cost',',','.')::numeric*100);k:=_body->>'kind';IF amount<=0 OR cost<0 OR k NOT IN ('PURCHASE','LOSS','ADJUST_IN','ADJUST_OUT') OR length(trim(_body->>'note'))<3 THEN RAISE EXCEPTION 'Invalid movement';END IF;IF EXISTS(SELECT 1 FROM public.supply_movements WHERE id=_body->>'id') THEN RETURN;END IF;SELECT * INTO s FROM public.supplies WHERE id=sid FOR UPDATE;IF s.id IS NULL THEN RAISE EXCEPTION 'Supply unavailable';END IF;IF k IN ('LOSS','ADJUST_OUT') THEN amount:=-amount;END IF;IF s.stock_milli+amount<0 THEN RAISE EXCEPTION 'Insufficient material';END IF;UPDATE public.supplies SET stock_milli=stock_milli+amount,unit_cost_cents=CASE WHEN k='PURCHASE' THEN cost ELSE unit_cost_cents END,updated_at=now()::text WHERE id=sid;INSERT INTO public.supply_movements(id,supply_id,quantity_milli,unit_cost_cents,kind,note,actor,created_at) VALUES(_body->>'id',sid,amount,cost,k,_body->>'note',_user,now()::text);ELSIF action='complete' THEN IF (_body->>'confirm')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Confirmation required';END IF;cid:=_body->>'id';SELECT * INTO b FROM public.bookings WHERE id=_body->>'booking_id' FOR UPDATE;IF b.id IS NULL OR b.status='CANCELLED' OR b.price_variable=1 OR b.price_cents<=0 THEN RAISE EXCEPTION 'Booking cannot be completed';END IF;IF EXISTS(SELECT 1 FROM public.service_completions WHERE booking_id=b.id AND voided_at IS NULL) THEN RAISE EXCEPTION 'Already completed';END IF;FOR r IN SELECT * FROM public.service_supplies WHERE service_id=b.service_id ORDER BY supply_id LOOP SELECT * INTO s FROM public.supplies WHERE id=r.supply_id FOR UPDATE;IF s.stock_milli<r.quantity_milli THEN RAISE EXCEPTION 'Insufficient material';END IF;END LOOP;INSERT INTO public.service_completions(id,booking_id,revenue_cents,created_at,actor) VALUES(cid,b.id,b.price_cents,now()::text,_user);FOR r IN SELECT * FROM public.service_supplies WHERE service_id=b.service_id ORDER BY supply_id LOOP SELECT * INTO s FROM public.supplies WHERE id=r.supply_id FOR UPDATE;UPDATE public.supplies SET stock_milli=stock_milli-r.quantity_milli,updated_at=now()::text WHERE id=s.id;INSERT INTO public.supply_movements(id,supply_id,completion_id,quantity_milli,unit_cost_cents,kind,note,actor,created_at) VALUES(gen_random_uuid()::text,s.id,cid,-r.quantity_milli,s.unit_cost_cents,'CONSUMPTION','Conclusão do atendimento',_user,now()::text);END LOOP;ELSIF action='undo' THEN cid:=_body->>'id';IF length(trim(_body->>'note'))<3 THEN RAISE EXCEPTION 'Reason required';END IF;SELECT * INTO c FROM public.service_completions WHERE id=cid FOR UPDATE;IF c.id IS NULL OR c.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Completion unavailable';END IF;FOR r IN SELECT * FROM public.supply_movements WHERE completion_id=cid AND kind='CONSUMPTION' ORDER BY supply_id LOOP UPDATE public.supplies SET stock_milli=stock_milli-r.quantity_milli,updated_at=now()::text WHERE id=r.supply_id;INSERT INTO public.supply_movements(id,supply_id,completion_id,quantity_milli,unit_cost_cents,kind,note,actor,created_at) VALUES(gen_random_uuid()::text,r.supply_id,cid,-r.quantity_milli,r.unit_cost_cents,'REVERSAL',_body->>'note',_user,now()::text);END LOOP;UPDATE public.service_completions SET voided_at=now()::text,void_reason=_body->>'note' WHERE id=cid;ELSE RAISE EXCEPTION 'Invalid action';END IF;END$$;
REVOKE ALL ON FUNCTION public.salon_supply_action(uuid,jsonb) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_supply_action(uuid,jsonb) TO service_role;
CREATE UNIQUE INDEX active_service_completion ON public.service_completions(booking_id) WHERE voided_at IS NULL;
CREATE FUNCTION public.salon_order_update(_user uuid,_id text,_status text,_payment text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$DECLARE s public.product_sales;r record;nextstatus text;nextpayment text;BEGIN IF NOT public.has_role(_user,'admin') THEN RAISE EXCEPTION 'Forbidden';END IF;SELECT * INTO s FROM public.product_sales WHERE id=_id FOR UPDATE;IF s.id IS NULL THEN RAISE EXCEPTION 'Order unavailable';END IF;nextstatus:=coalesce(_status,s.status);nextpayment:=coalesce(_payment,s.payment_status);IF nextstatus NOT IN ('PENDING','CONFIRMED','READY','DELIVERED','CANCELLED') OR nextpayment NOT IN ('DUE_AT_PICKUP','DUE_AT_APPOINTMENT','AWAITING_PIX','PAID') THEN RAISE EXCEPTION 'Invalid status';END IF;IF (s.status='CANCELLED' AND nextstatus<>'CANCELLED') OR (s.status='DELIVERED' AND nextstatus='CANCELLED') OR (nextstatus='CANCELLED' AND nextpayment='PAID') THEN RAISE EXCEPTION 'Order cannot be cancelled or reopened';END IF;IF nextstatus='CANCELLED' AND s.status<>'CANCELLED' THEN FOR r IN SELECT * FROM public.product_sale_items WHERE sale_id=_id AND is_preorder=0 ORDER BY product_id LOOP UPDATE public.products SET stock=stock+r.quantity,updated_at=now()::text WHERE id=r.product_id;END LOOP;END IF;UPDATE public.product_sales SET status=nextstatus,payment_status=nextpayment,updated_at=now()::text WHERE id=_id;END$$;
REVOKE ALL ON FUNCTION public.salon_order_update(uuid,text,text,text) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_order_update(uuid,text,text,text) TO service_role;
CREATE FUNCTION public.salon_block_interval(_user uuid,_date text,_slots text[],_old text[] DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN IF NOT public.has_role(_user,'admin') THEN RAISE EXCEPTION 'Forbidden';END IF;IF _old IS NOT NULL THEN IF (SELECT count(*) FROM public.blocked_slots WHERE date=_date AND slot=ANY(_old))<>array_length(_old,1) OR EXISTS(SELECT 1 FROM public.booked_slots WHERE date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Schedule changed';END IF;DELETE FROM public.blocked_slots WHERE date=_date AND slot=ANY(_old);END IF;INSERT INTO public.blocked_slots(date,slot) SELECT _date,s FROM unnest(_slots) AS s WHERE NOT EXISTS(SELECT 1 FROM public.booked_slots WHERE date=_date AND slot=s) ON CONFLICT DO NOTHING;END$$;
REVOKE ALL ON FUNCTION public.salon_block_interval(uuid,text,text[],text[]) FROM PUBLIC;GRANT EXECUTE ON FUNCTION public.salon_block_interval(uuid,text,text[],text[]) TO service_role;

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0004_plan_enforcement.sql
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0005_owner_admin_grant.sql
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.grant_owner_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF lower(NEW.email)='neifranchi@gmail.com' THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id,'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.grant_owner_admin() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_owner_admin ON auth.users;
CREATE TRIGGER on_auth_user_owner_admin AFTER INSERT OR UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.grant_owner_admin();
INSERT INTO public.user_roles(user_id, role) SELECT id,'admin' FROM auth.users WHERE lower(email)='neifranchi@gmail.com' ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- BASE: drizzle/migrations/0006_default_plan_agenda.sql
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_plan() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce((SELECT CASE WHEN trim(both '"' from value) IN ('agenda','gestao','premium') THEN trim(both '"' from value) END FROM public.settings WHERE key='plan'),'agenda')
$$;

UPDATE public.settings SET value='"agenda"' WHERE key='plan' AND trim(both '"' from value)='premium';

-- ----------------------------------------------------------------------------
-- CURRENT: drizzle/migrations/0000_client_manager_and_platform_plan_security.sql
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_manage_plan() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM auth.users u JOIN public.user_roles r ON r.user_id=u.id AND r.role='admin' WHERE u.id=(select auth.uid()) AND lower(u.email)='neifranchi@gmail.com' AND u.email_confirmed_at IS NOT NULL) $$;
REVOKE EXECUTE ON FUNCTION public.can_manage_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_plan() TO authenticated, service_role;
DROP POLICY IF EXISTS admin_settings ON public.settings;
CREATE POLICY admin_settings_read ON public.settings FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY admin_settings_insert ON public.settings FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')) AND (key NOT IN ('plan','installation_license') OR (select public.can_manage_plan())));
CREATE POLICY admin_settings_update ON public.settings FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')) AND (key NOT IN ('plan','installation_license') OR (select public.can_manage_plan()))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')) AND (key NOT IN ('plan','installation_license') OR (select public.can_manage_plan())));
CREATE POLICY admin_settings_delete ON public.settings FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')) AND (key NOT IN ('plan','installation_license') OR (select public.can_manage_plan())));
CREATE OR REPLACE FUNCTION public.salon_auth_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.profiles(id,email,name) VALUES(NEW.id,NEW.email,coalesce(NEW.raw_user_meta_data->>'name',NEW.raw_user_meta_data->>'full_name','')) ON CONFLICT(id) DO UPDATE SET email=excluded.email; IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email) IN ('neifranchi@gmail.com','alexmouramark03@gmail.com') THEN INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT DO NOTHING; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.grant_owner_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email) IN ('neifranchi@gmail.com','alexmouramark03@gmail.com') THEN INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT DO NOTHING; END IF; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS salon_auth_profile ON auth.users;
DROP TRIGGER IF EXISTS salon_installation_auth_profile ON auth.users;
CREATE TRIGGER salon_installation_auth_profile AFTER INSERT OR UPDATE OF email,email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.salon_auth_profile();

-- ----------------------------------------------------------------------------
-- CURRENT: drizzle/migrations/0001_restore_remix_plan_module_guards.sql
-- ----------------------------------------------------------------------------
DO $$ DECLARE item record; BEGIN FOR item IN SELECT * FROM (VALUES ('cash_entries','financeiro'),('products','loja'),('product_images','loja'),('product_sales','loja'),('product_sale_items','loja'),('product_orders','loja'),('product_order_items','loja'),('stock_movements','estoque'),('inventory_operations','estoque'),('supplies','insumos'),('supply_movements','insumos'),('service_supplies','insumos'),('service_completions','insumos')) AS guards(table_name,module) LOOP IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=('public.'||item.table_name)::regclass AND tgname='plan_'||item.module) THEN EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_plan_module(%L)','plan_'||item.module,item.table_name,item.module); END IF; END LOOP; END $$;

-- ----------------------------------------------------------------------------
-- CURRENT: drizzle/migrations/0002_independent_professionals.sql
-- ----------------------------------------------------------------------------
CREATE TABLE public.professionals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  bio text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  invite_email text NOT NULL UNIQUE,
  user_id uuid UNIQUE,
  schedule jsonb NOT NULL DEFAULT '{}'::jsonb,
  custom_domain text UNIQUE,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.professionals TO authenticated;
GRANT ALL ON public.professionals TO service_role;
ALTER TABLE public.professionals ENABLE ROW LEVEL SECURITY;
CREATE POLICY pro_read ON public.professionals FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY pro_admin_insert ON public.professionals FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY pro_update ON public.professionals FOR UPDATE TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))) WITH CHECK (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY pro_admin_delete ON public.professionals FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));

CREATE OR REPLACE FUNCTION public.my_professional_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT id FROM public.professionals WHERE user_id=auth.uid() AND active $$;
REVOKE EXECUTE ON FUNCTION public.my_professional_id() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_professional_id() TO authenticated, service_role;

ALTER TABLE public.services ADD COLUMN professional_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';
ALTER TABLE public.bookings ADD COLUMN professional_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';
ALTER TABLE public.booked_slots ADD COLUMN professional_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';
ALTER TABLE public.blocked_slots ADD COLUMN professional_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';
ALTER TABLE public.booked_slots DROP CONSTRAINT booked_slots_pkey, ADD PRIMARY KEY (professional_id,date,slot);
ALTER TABLE public.blocked_slots DROP CONSTRAINT blocked_slots_pkey, ADD PRIMARY KEY (professional_id,date,slot);
CREATE INDEX services_professional_idx ON public.services(professional_id);
CREATE INDEX bookings_professional_date_idx ON public.bookings(professional_id,date);

DROP POLICY admin_services ON public.services;
CREATE POLICY admin_services ON public.services FOR ALL TO authenticated
 USING ((professional_id='00000000-0000-0000-0000-000000000000' AND (select public.has_role((select auth.uid()),'admin'))) OR professional_id=(select public.my_professional_id()))
 WITH CHECK ((professional_id='00000000-0000-0000-0000-000000000000' AND (select public.has_role((select auth.uid()),'admin'))) OR professional_id=(select public.my_professional_id()));
DROP POLICY own_bookings ON public.bookings;
CREATE POLICY own_bookings ON public.bookings FOR SELECT TO authenticated
 USING (user_sub=(select auth.uid()) OR (professional_id='00000000-0000-0000-0000-000000000000' AND (select public.has_role((select auth.uid()),'admin'))) OR professional_id=(select public.my_professional_id()));
DROP POLICY admin_blocks ON public.blocked_slots;
CREATE POLICY admin_blocks ON public.blocked_slots FOR ALL TO authenticated
 USING ((professional_id='00000000-0000-0000-0000-000000000000' AND (select public.has_role((select auth.uid()),'admin'))) OR professional_id=(select public.my_professional_id()))
 WITH CHECK ((professional_id='00000000-0000-0000-0000-000000000000' AND (select public.has_role((select auth.uid()),'admin'))) OR professional_id=(select public.my_professional_id()));

CREATE OR REPLACE FUNCTION public.salon_can_manage(_user uuid,_pid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT (_pid='00000000-0000-0000-0000-000000000000' AND public.has_role(_user,'admin')) OR EXISTS(SELECT 1 FROM public.professionals WHERE id=_pid AND user_id=_user AND active) $$;
REVOKE EXECUTE ON FUNCTION public.salon_can_manage(uuid,uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salon_can_manage(uuid,uuid) TO service_role;

DROP FUNCTION public.salon_occupancy(text);
CREATE FUNCTION public.salon_occupancy(_date text,_pid uuid DEFAULT '00000000-0000-0000-0000-000000000000') RETURNS TABLE(slot text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT slot FROM public.booked_slots WHERE date=_date AND professional_id=_pid UNION SELECT slot FROM public.blocked_slots WHERE date=_date AND professional_id=_pid $$;
GRANT EXECUTE ON FUNCTION public.salon_occupancy(text,uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.salon_create_booking(_user uuid, _service text, _date text, _time text, _name text, _phone text, _method text, _slots text[])
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$DECLARE s public.services;bid text:=gen_random_uuid()::text;BEGIN IF _user IS NULL THEN RAISE EXCEPTION 'Sign in required';END IF;SELECT * INTO s FROM public.services WHERE id=_service AND active=1;IF s.id IS NULL THEN RAISE EXCEPTION 'Service unavailable';END IF;IF s.professional_id<>'00000000-0000-0000-0000-000000000000' AND NOT EXISTS(SELECT 1 FROM public.professionals WHERE id=s.professional_id AND active) THEN RAISE EXCEPTION 'Service unavailable';END IF;IF _method NOT IN ('PIX','IN_PERSON') OR (s.price_variable=1 AND _method='PIX') OR (s.allow_in_person_payment=0 AND _method='IN_PERSON') OR (s.professional_id<>'00000000-0000-0000-0000-000000000000' AND _method<>'IN_PERSON') THEN RAISE EXCEPTION 'Invalid payment';END IF;IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE professional_id=s.professional_id AND date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Time blocked';END IF;INSERT INTO public.bookings(id,service_id,user_sub,date,time,name,phone,price_cents,price_variable,payment_method,payment_status,created_at,professional_id) VALUES(bid,s.id,_user,_date,_time,_name,_phone,s.price_cents,s.price_variable,_method,CASE WHEN _method='PIX' THEN 'AWAITING_PAYMENT' ELSE 'PENDING' END,now()::text,s.professional_id);INSERT INTO public.booked_slots(booking_id,date,slot,professional_id) SELECT bid,_date,unnest(_slots),s.professional_id;UPDATE public.profiles SET name=_name,phone=_phone WHERE id=_user;IF s.professional_id='00000000-0000-0000-0000-000000000000' THEN INSERT INTO public.owner_notifications(id,kind,title,body,link,created_at) VALUES(gen_random_uuid()::text,'BOOKING','Novo agendamento',_name||' · '||s.name||' · '||_date||' '||_time,'/admin/agenda?date='||_date,now()::text);END IF;RETURN bid;END$function$;

CREATE OR REPLACE FUNCTION public.salon_change_booking(_id text, _user uuid, _action text, _date text DEFAULT NULL::text, _time text DEFAULT NULL::text, _slots text[] DEFAULT NULL::text[])
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$DECLARE pid uuid;BEGIN SELECT professional_id INTO pid FROM public.bookings WHERE id=_id AND (user_sub=_user OR public.salon_can_manage(_user,professional_id));IF pid IS NULL THEN RAISE EXCEPTION 'Forbidden';END IF;IF _action='cancel' THEN UPDATE public.bookings SET status='CANCELLED',cancelled_at=now()::text WHERE id=_id;DELETE FROM public.booked_slots WHERE booking_id=_id;ELSIF _action='reschedule' THEN IF EXISTS(SELECT 1 FROM public.blocked_slots WHERE professional_id=pid AND date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Time blocked';END IF;DELETE FROM public.booked_slots WHERE booking_id=_id;UPDATE public.bookings SET date=_date,time=_time WHERE id=_id;INSERT INTO public.booked_slots(booking_id,date,slot,professional_id) SELECT _id,_date,unnest(_slots),pid;ELSE RAISE EXCEPTION 'Invalid action';END IF;END$function$;

CREATE OR REPLACE FUNCTION public.salon_cancel(_id text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$BEGIN IF NOT EXISTS(SELECT 1 FROM public.bookings WHERE id=_id AND (user_sub=auth.uid() OR public.salon_can_manage(auth.uid(),professional_id))) THEN RAISE EXCEPTION 'Forbidden'; END IF; UPDATE public.bookings SET status='CANCELLED',cancelled_at=now()::text WHERE id=_id; DELETE FROM public.booked_slots WHERE booking_id=_id; END$function$;

DROP FUNCTION public.salon_block_interval(uuid,text,text[],text[]);
CREATE FUNCTION public.salon_block_interval(_user uuid, _date text, _slots text[], _old text[] DEFAULT NULL::text[], _pid uuid DEFAULT '00000000-0000-0000-0000-000000000000')
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$BEGIN IF NOT public.salon_can_manage(_user,_pid) THEN RAISE EXCEPTION 'Forbidden';END IF;IF _old IS NOT NULL THEN IF (SELECT count(*) FROM public.blocked_slots WHERE professional_id=_pid AND date=_date AND slot=ANY(_old))<>array_length(_old,1) OR EXISTS(SELECT 1 FROM public.booked_slots WHERE professional_id=_pid AND date=_date AND slot=ANY(_slots)) THEN RAISE EXCEPTION 'Schedule changed';END IF;DELETE FROM public.blocked_slots WHERE professional_id=_pid AND date=_date AND slot=ANY(_old);END IF;INSERT INTO public.blocked_slots(date,slot,professional_id) SELECT _date,s,_pid FROM unnest(_slots) AS s WHERE NOT EXISTS(SELECT 1 FROM public.booked_slots WHERE professional_id=_pid AND date=_date AND slot=s) ON CONFLICT DO NOTHING;END$function$;
REVOKE EXECUTE ON FUNCTION public.salon_block_interval(uuid,text,text[],text[],uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salon_block_interval(uuid,text,text[],text[],uuid) TO service_role;

DROP FUNCTION IF EXISTS public.salon_reserve(text,text,text,text,text,text,text[]);

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('salon-media', 'salon-media', true),
  ('salon-receipts', 'salon-receipts', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS public_salon_media_read ON storage.objects;
CREATE POLICY public_salon_media_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'salon-media');

-- ----------------------------------------------------------------------------
-- ADMIN AUTO-GRANT TRIGGERS (3 authorized admin emails)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.salon_auth_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles(id, email, name)
  VALUES (
    NEW.id,
    NEW.email,
    coalesce(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO UPDATE SET email = excluded.email;

  IF NEW.email_confirmed_at IS NOT NULL
     AND lower(NEW.email) IN (
       'neifranchi@gmail.com',
       'alexmouramark03@gmail.com',
       'alexandrecabeleireirosite@gmail.com'
     ) THEN
    INSERT INTO public.user_roles(user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.grant_owner_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND lower(NEW.email) IN (
       'neifranchi@gmail.com',
       'alexmouramark03@gmail.com',
       'alexandrecabeleireirosite@gmail.com'
     ) THEN
    INSERT INTO public.user_roles(user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END
$$;

REVOKE EXECUTE ON FUNCTION public.grant_owner_admin() FROM PUBLIC, anon, authenticated;

INSERT INTO public.user_roles(user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE email_confirmed_at IS NOT NULL
  AND lower(email) IN (
    'neifranchi@gmail.com',
    'alexmouramark03@gmail.com',
    'alexandrecabeleireirosite@gmail.com'
  )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- SEED DATA MIGRATED FROM LOVABLE
-- ----------------------------------------------------------------------------

-- Settings
INSERT INTO public.settings (key, value) VALUES
  ('closed_interval', '{"enabled":false,"start":"11:30","end":"14:00"}'),
  ('schedule', '{"0":null,"1":["08:00","19:00"],"2":["08:00","19:00"],"3":["08:00","19:00"],"4":["08:00","19:00"],"5":["08:00","19:00"],"6":["08:00","19:00"]}'),
  ('plan', '"premium"'),
  ('barber_profile', '{"name":"Alexandre Cabeleireiro","bio":"Atendimento profissional unissex no Salão Lelo, no centro de Araraquara, com hora marcada e ambiente acolhedor.","yearsExperience":26}'),
  ('installation_brand', '{"name":"Alexandre Cabeleireiro","tagline":"Cabeleireiro Unissex","bio":"Atendimento profissional unissex no Salão Lelo, no centro de Araraquara, com hora marcada e ambiente acolhedor.","yearsExperience":26,"logo":"/assets/alexandre-logo-wide.webp","heroLogo":"/assets/alexandre-logo-square.webp","heroImage":"/assets/alexandre-atendimento.webp","whatsapp":"5516997855663","address":"Rua Gonçalves Dias, 244 — Centro, Araraquara - SP (Salão Lelo)","hours":"Segunda a Sábado das 08:00 às 19:00 · Domingo fechado","instagram":"","facebook":"","reviewUrl":"","siteUrl":"https://alexandrecabeleireiro.com.br","examples":[{"image":"/assets/template/example-workstation.webp","title":"Estação de atendimento"},{"image":"/assets/template/example-reception.webp","title":"Ambiente acolhedor"},{"image":"/assets/template/example-products.webp","title":"Produtos selecionados"}],"theme":"barber","appIcons":["/assets/pwa/alexandre-192.png","/assets/pwa/alexandre-512.png"]}'),
  ('owner_notifications', '{"from":"Alexandre Cabeleireiro <contato@alexandrecabeleireiro.com.br>","to":"Alexandrecabeleireirosite@gmail.com"}')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 9 Active Services
INSERT INTO public.services (
  id, name, icon, description, duration_min, interleaved_blocks,
  price_cents, price_variable, allow_in_person_payment, active, professional_id
) VALUES
  ('alexandre-corte-masculino', 'Corte Masculino', 'scissors', 'Atendimento masculino.', 45, NULL, 4500, 0, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-corte-feminino', 'Corte Feminino', 'womens_cut', 'Atendimento feminino.', 45, NULL, 6000, 0, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-corte-escova', 'Corte e Escova', 'brush', 'Preço a combinar após avaliação.', 60, NULL, 9000, 1, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-escova', 'Escova', 'brush', 'Preço a combinar após avaliação.', 60, NULL, 6000, 1, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-aplicacao-coloracao', 'Aplicação de Coloração (mão de obra sem escova)', 'color', 'Mão de obra, sem escova.', 60, NULL, 6000, 0, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-coloracao', 'Coloração sem Escova', 'color', 'Valor a combinar após avaliação.', 60, NULL, 0, 1, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-progressiva', 'Progressiva', 'progressiva', 'Valor a combinar após avaliação.', 180, NULL, 0, 1, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-selante-botox', 'Selante ou Botox', 'botox', 'Valor a combinar após avaliação.', 150, NULL, 0, 1, 1, 1, '00000000-0000-0000-0000-000000000000'),
  ('alexandre-luzes', 'Luzes', 'highlights', 'Valor a combinar após avaliação.', 210, NULL, 0, 1, 1, 1, '00000000-0000-0000-0000-000000000000')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  icon = EXCLUDED.icon,
  description = EXCLUDED.description,
  duration_min = EXCLUDED.duration_min,
  interleaved_blocks = EXCLUDED.interleaved_blocks,
  price_cents = EXCLUDED.price_cents,
  price_variable = EXCLUDED.price_variable,
  allow_in_person_payment = EXCLUDED.allow_in_person_payment,
  active = EXCLUDED.active,
  professional_id = EXCLUDED.professional_id;

-- Migrated Booking & Booked Slots
INSERT INTO public.bookings (
  id, service_id, user_sub, name, phone, date, time, status,
  price_cents, price_variable, payment_method, payment_status,
  receipt_key, created_at, cancelled_at, professional_id
) VALUES (
  'a5b31a87-29ae-4b7c-86cb-1886d60f666f',
  'alexandre-corte-masculino',
  NULL,
  'claudinei franchi',
  '16997813038',
  '2026-12-02',
  '10:15',
  'CONFIRMED',
  4500,
  0,
  'IN_PERSON',
  'PENDING',
  NULL,
  now()::text,
  NULL,
  '00000000-0000-0000-0000-000000000000'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.booked_slots (booking_id, date, slot, professional_id) VALUES
  ('a5b31a87-29ae-4b7c-86cb-1886d60f666f', '2026-12-02', '10:15', '00000000-0000-0000-0000-000000000000'),
  ('a5b31a87-29ae-4b7c-86cb-1886d60f666f', '2026-12-02', '10:30', '00000000-0000-0000-0000-000000000000'),
  ('a5b31a87-29ae-4b7c-86cb-1886d60f666f', '2026-12-02', '10:45', '00000000-0000-0000-0000-000000000000')
ON CONFLICT (professional_id, date, slot) DO NOTHING;
