CREATE OR REPLACE FUNCTION public.current_plan() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce((SELECT CASE WHEN trim(both '"' from value) IN ('agenda','gestao','premium') THEN trim(both '"' from value) END FROM public.settings WHERE key='plan'),'agenda')
$$;

UPDATE public.settings SET value='"agenda"' WHERE key='plan' AND trim(both '"' from value)='premium';
