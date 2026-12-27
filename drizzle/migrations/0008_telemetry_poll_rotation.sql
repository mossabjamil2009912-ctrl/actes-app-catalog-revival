ALTER TABLE public.monitored_systems ADD COLUMN IF NOT EXISTS polled_at timestamptz;

CREATE OR REPLACE FUNCTION public.claim_telemetry_poll(p_manual boolean, p_lock_until timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_key text := CASE WHEN p_manual THEN 'poll-manual' ELSE 'poll' END;
BEGIN
  PERFORM pg_advisory_xact_lock(918273645);
  IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key = 'poll-running' AND next_allowed_at > now()) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key = v_key AND next_allowed_at > now()) THEN RETURN false; END IF;
  INSERT INTO public.telemetry_request_state(key, next_allowed_at)
  VALUES ('poll-running', p_lock_until),
         (v_key, now() + CASE WHEN p_manual THEN interval '1 minute' ELSE interval '40 seconds' END)
  ON CONFLICT (key) DO UPDATE SET next_allowed_at = EXCLUDED.next_allowed_at;
  RETURN true;
END;
$function$;