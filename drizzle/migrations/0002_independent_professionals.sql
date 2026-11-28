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