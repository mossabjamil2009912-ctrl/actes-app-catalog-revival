CREATE TABLE public.cloud_users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND length(email) BETWEEN 5 AND 254),
  username text NOT NULL,
  display_name text NOT NULL,
  account_type text NOT NULL DEFAULT 'owner' CHECK (account_type IN ('owner','installer')),
  phone text CHECK (phone IS NULL OR phone ~ '^[0-9]{9,15}$'),
  session_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.cloud_users TO service_role;
ALTER TABLE public.cloud_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.cloud_station_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id uuid NOT NULL REFERENCES public.monitored_systems(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(email) AND length(email) BETWEEN 5 AND 254),
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner','viewer')),
  granted_by text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (system_id, email)
);
CREATE INDEX cloud_station_access_email_idx ON public.cloud_station_access (email);
GRANT ALL ON public.cloud_station_access TO service_role;
ALTER TABLE public.cloud_station_access ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.cloud_station_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.cloud_users(id) ON DELETE CASCADE,
  email text NOT NULL,
  brand text NOT NULL CHECK (brand IN ('solis','deye','huawei')),
  station_id text NOT NULL CHECK (length(station_id) BETWEEN 1 AND 60),
  serial text NOT NULL DEFAULT '',
  station_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  system_id uuid REFERENCES public.monitored_systems(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX cloud_station_requests_user_idx ON public.cloud_station_requests (user_id, created_at DESC);
CREATE INDEX cloud_station_requests_status_idx ON public.cloud_station_requests (status, created_at DESC);
CREATE INDEX cloud_station_requests_system_idx ON public.cloud_station_requests (system_id);
GRANT ALL ON public.cloud_station_requests TO service_role;
ALTER TABLE public.cloud_station_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.reserve_cloud_account_verification(p_id uuid, p_phone text, p_hash text, p_requester text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
PERFORM pg_advisory_xact_lock(91834652);
IF p_phone IS NULL OR p_hash IS NULL OR p_requester IS NULL OR p_phone !~ '^967(77|78|71|70|73)[0-9]{7}$' OR length(p_hash)<>64 OR length(p_requester)<>64 THEN RETURN 'invalid'; END IF;
IF EXISTS(SELECT 1 FROM public.cloud_verifications WHERE phone=p_phone AND created_at>now()-interval '60 seconds') THEN RETURN 'cooldown'; END IF;
IF (SELECT count(*) FROM public.cloud_verifications WHERE phone=p_phone AND created_at>now()-interval '1 hour')>=3 OR (SELECT count(*) FROM public.cloud_verifications WHERE requester_hash=p_requester AND created_at>now()-interval '1 hour')>=3 OR (SELECT count(*) FROM public.cloud_verifications WHERE created_at>now()-interval '1 hour')>=30 OR (SELECT count(*) FROM public.cloud_verifications WHERE created_at>now()-interval '24 hours')>=60 THEN RETURN 'limited'; END IF;
UPDATE public.cloud_verifications SET consumed_at=now() WHERE phone=p_phone AND consumed_at IS NULL;
INSERT INTO public.cloud_verifications(id,phone,code_hash,expires_at,requester_hash) VALUES(p_id,p_phone,p_hash,now()+interval '5 minutes',p_requester);
RETURN 'reserved';
END $function$;
REVOKE EXECUTE ON FUNCTION public.reserve_cloud_account_verification(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_cloud_account_verification(uuid,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.send_cloud_account_support(p_id uuid, p_phone text, p_name text, p_system uuid, p_text text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE c public.customers; s public.monitored_systems; prior public.messages;
BEGIN
SELECT * INTO s FROM public.monitored_systems WHERE id=p_system;
IF NOT FOUND OR p_phone IS NULL OR p_phone !~ '^[0-9]{9,15}$' THEN RAISE EXCEPTION 'Unauthorized'; END IF;
INSERT INTO public.customers(phone,name) VALUES(p_phone,p_name) ON CONFLICT(phone) DO NOTHING;
SELECT * INTO c FROM public.customers WHERE phone=p_phone FOR UPDATE;
SELECT * INTO prior FROM public.messages WHERE id=p_id;
IF FOUND THEN
IF prior.customer_id<>c.id OR prior.cloud_system_id IS DISTINCT FROM p_system OR prior.text<>p_text THEN RAISE EXCEPTION 'Unauthorized'; END IF;
RETURN false;
END IF;
INSERT INTO public.messages(id,customer_id,direction,kind,text,cloud_system_id) VALUES(p_id,c.id,'customer','text',p_text,p_system);
UPDATE public.customers SET app_chat=true,support_mode=true,unread=unread+1,last_message=p_text,last_at=now(),deleted_at=CASE WHEN blocked THEN deleted_at ELSE NULL END WHERE id=c.id;
IF NOT EXISTS(SELECT 1 FROM public.support_tickets WHERE customer_id=c.id AND device=p_system::text AND status<>'resolved') THEN
INSERT INTO public.support_tickets(customer_id,phone,name,device,issue_type,description) VALUES(c.id,p_phone,coalesce(c.name,p_name),p_system::text,'محادثة ACTES Cloud',coalesce(s.customer_name,s.station_id)||' · '||s.station_id||E'\n'||p_text);
END IF;
RETURN true;
END $function$;
REVOKE EXECUTE ON FUNCTION public.send_cloud_account_support(uuid,text,text,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_cloud_account_support(uuid,text,text,uuid,text) TO service_role;