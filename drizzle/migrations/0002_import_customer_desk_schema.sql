ALTER TABLE public.catalog_chunks ADD COLUMN IF NOT EXISTS fts tsvector GENERATED ALWAYS AS (to_tsvector('simple', coalesce(content,''))) STORED;
CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq START 1010;
GRANT USAGE ON SEQUENCE public.support_ticket_seq TO service_role;
CREATE TABLE public.desk_app_settings ("key" text NOT NULL, "value" numeric NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, "text_value" text, PRIMARY KEY ("key"));
GRANT ALL ON public.desk_app_settings TO service_role; ALTER TABLE public.desk_app_settings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.bot_texts ("key" text NOT NULL, "msg_key" text NOT NULL, "kind" text DEFAULT 'text' NOT NULL, "section" text DEFAULT 'رسائل أخرى' NOT NULL, "place" text, "sort" integer DEFAULT 0 NOT NULL, "original" text NOT NULL, "value" text, "btn_id" text, "btn_desc" text, "desc_value" text, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("key"));
GRANT ALL ON public.bot_texts TO service_role; ALTER TABLE public.bot_texts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.bot_steps ("id" text DEFAULT substr(md5((random())::text), 1, 8) NOT NULL, "trigger_key" text, "trigger_id" text, "trigger_title" text, "section" text, "body" text DEFAULT '' NOT NULL, "kind" text DEFAULT 'buttons' NOT NULL, "list_button" text, "options" jsonb DEFAULT '[]'::jsonb NOT NULL, "active" boolean DEFAULT true NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.bot_steps TO service_role; ALTER TABLE public.bot_steps ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.catalog_items ("key" text NOT NULL, "kind" text DEFAULT 'item' NOT NULL, "category" text DEFAULT 'other' NOT NULL, "category_title" text, "name" text NOT NULL, "unit" text, "price" numeric, "label" text, "pdf_url" text, "specs" jsonb DEFAULT '{}'::jsonb NOT NULL, "active" boolean DEFAULT true NOT NULL, "sort" integer DEFAULT 0 NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, "auto_rules" jsonb DEFAULT '[]'::jsonb NOT NULL, PRIMARY KEY ("key"));
GRANT ALL ON public.catalog_items TO service_role; ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.preset_reports ("preset_title" text NOT NULL, "kind" text NOT NULL, "path" text NOT NULL, "file_name" text NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("preset_title","kind"));
GRANT ALL ON public.preset_reports TO service_role; ALTER TABLE public.preset_reports ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.customers ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "phone" text NOT NULL, "name" text, "city" text, "notes" text, "system" text, "last_message" text, "stage" text DEFAULT 'new' NOT NULL, "unread" integer DEFAULT 0 NOT NULL, "last_at" timestamptz DEFAULT now() NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, "bot_paused" boolean DEFAULT false NOT NULL, "deleted_at" timestamptz, "blocked" boolean DEFAULT false NOT NULL, "hidden_before" timestamptz, PRIMARY KEY ("id"));
GRANT ALL ON public.customers TO service_role; ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.customers("phone");
CREATE TABLE public.messages ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "customer_id" uuid NOT NULL REFERENCES public.customers("id") ON DELETE CASCADE, "direction" text DEFAULT 'customer' NOT NULL, "kind" text DEFAULT 'text' NOT NULL, "text" text DEFAULT '' NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, "file_name" text, "media_id" text, "media_url" text, "mime" text, PRIMARY KEY ("id"));
GRANT ALL ON public.messages TO service_role; ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY; CREATE INDEX messages_customer_created_idx ON public.messages (customer_id, created_at);
CREATE TABLE public.quotes ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "quote_no" text DEFAULT ('ACTES-Q-'::text || to_char(now(), 'YYMMDD-HH24MISS'::text)) NOT NULL, "customer_id" uuid REFERENCES public.customers("id") ON DELETE SET NULL, "customer_name" text, "phone" text, "city" text, "items" jsonb DEFAULT '[]'::jsonb NOT NULL, "total" numeric DEFAULT 0 NOT NULL, "notes" text, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.quotes TO service_role; ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.quotes("customer_id");
CREATE TABLE public.orders ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "customer_id" uuid REFERENCES public.customers("id") ON DELETE SET NULL, "phone" text NOT NULL, "name" text, "city" text, "amount" text, "details" text, "invoice_no" text, "method" text, "status" text DEFAULT 'pending' NOT NULL, "decided_at" timestamptz, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.orders TO service_role; ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.orders("customer_id");
CREATE TABLE public.orders_legacy ("id" text NOT NULL, "payload" jsonb DEFAULT '{}'::jsonb NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.orders_legacy TO service_role; ALTER TABLE public.orders_legacy ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.support_tickets ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "ticket_no" text DEFAULT ('ACTES-SUP-'::text || (nextval('public.support_ticket_seq'::regclass))::text) NOT NULL, "customer_id" uuid REFERENCES public.customers("id") ON DELETE SET NULL, "phone" text NOT NULL, "name" text, "city" text, "device" text, "issue_type" text, "description" text, "media_id" text, "media_type" text, "status" text DEFAULT 'open' NOT NULL, "assigned_to" text, "resolved_at" timestamptz, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.support_tickets TO service_role; ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.support_tickets("customer_id");
CREATE TABLE public.report_requests ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "customer_id" uuid REFERENCES public.customers("id") ON DELETE SET NULL, "phone" text NOT NULL, "name" text, "system_label" text, "kind" text DEFAULT 'pvsyst' NOT NULL, "status" text DEFAULT 'pending' NOT NULL, "sent_at" timestamptz, "created_at" timestamptz DEFAULT now() NOT NULL, "file_path" text, "file_name" text, "city" text, "lat" double precision, "lon" double precision, "tilt" double precision, "azimuth" text, "loads" jsonb, PRIMARY KEY ("id"));
GRANT ALL ON public.report_requests TO service_role; ALTER TABLE public.report_requests ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.report_requests("customer_id");
CREATE TABLE public.notifications ("id" text NOT NULL, "payload" jsonb DEFAULT '{}'::jsonb NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.notifications TO service_role; ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.bot_button_locks ("context_id" text NOT NULL, "choice" text, "phone" text, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("context_id"));
GRANT ALL ON public.bot_button_locks TO service_role; ALTER TABLE public.bot_button_locks ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.acts_engineers ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "kind" text DEFAULT 'engineer' NOT NULL, "status" text DEFAULT 'pending' NOT NULL, "reject_reason" text, "name" text NOT NULL, "phone" text NOT NULL, "email" text, "photo_url" text, "specialty" text NOT NULL, "university" text, "grad_year" integer, "qualifications" text, "skills" text[] DEFAULT '{}'::text[] NOT NULL, "tools" text[] DEFAULT '{}'::text[] NOT NULL, "services" text[] DEFAULT '{}'::text[] NOT NULL, "years_exp" integer DEFAULT 0 NOT NULL, "projects" jsonb DEFAULT '[]'::jsonb NOT NULL, "governorate" text, "city" text, "bio" text, "created_at" timestamptz DEFAULT now() NOT NULL, "updated_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.acts_engineers TO service_role; ALTER TABLE public.acts_engineers ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.acts_service_requests ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "engineer_id" uuid REFERENCES public.acts_engineers("id") ON DELETE SET NULL, "customer_id" uuid REFERENCES public.customers("id") ON DELETE SET NULL, "name" text, "phone" text NOT NULL, "service" text NOT NULL, "governorate" text, "city" text, "location" text, "description" text DEFAULT '' NOT NULL, "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL, "status" text DEFAULT 'new' NOT NULL, "admin_notes" text, "review_token" text DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL, "completed_at" timestamptz, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.acts_service_requests TO service_role; ALTER TABLE public.acts_service_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON public.acts_service_requests("engineer_id"); CREATE INDEX ON public.acts_service_requests("customer_id"); CREATE UNIQUE INDEX ON public.acts_service_requests("review_token");
CREATE TABLE public.acts_reviews ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "request_id" uuid NOT NULL UNIQUE REFERENCES public.acts_service_requests("id") ON DELETE CASCADE, "engineer_id" uuid NOT NULL REFERENCES public.acts_engineers("id") ON DELETE CASCADE, "rating" integer NOT NULL, "quality" integer NOT NULL, "punctuality" integer NOT NULL, "professionalism" integer NOT NULL, "responsiveness" integer NOT NULL, "comment" text, "reviewer_name" text, "hidden" boolean DEFAULT false NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.acts_reviews TO service_role; ALTER TABLE public.acts_reviews ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.acts_reviews("engineer_id");
CREATE TABLE public.acts_review_reports ("id" uuid DEFAULT gen_random_uuid() NOT NULL, "review_id" uuid NOT NULL REFERENCES public.acts_reviews("id") ON DELETE CASCADE, "reason" text NOT NULL, "resolved" boolean DEFAULT false NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("id"));
GRANT ALL ON public.acts_review_reports TO service_role; ALTER TABLE public.acts_review_reports ENABLE ROW LEVEL SECURITY; CREATE INDEX ON public.acts_review_reports("review_id");
CREATE INDEX catalog_chunks_fts_idx ON public.catalog_chunks USING gin (fts);
CREATE OR REPLACE FUNCTION public.acts_review_after_done() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.acts_service_requests WHERE id = NEW.request_id AND status = 'done') THEN
    RAISE EXCEPTION 'Review allowed only after the request is done';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER acts_reviews_require_done BEFORE INSERT ON public.acts_reviews FOR EACH ROW EXECUTE FUNCTION public.acts_review_after_done();
CREATE OR REPLACE FUNCTION public.search_catalog_chunks(q text, lim integer DEFAULT 8)
RETURNS TABLE(catalog_id uuid, title text, page integer, content text, score real)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT c.catalog_id, k.title, c.page, c.content, ts_rank(c.fts, websearch_to_tsquery('simple', q)) AS score
  FROM public.catalog_chunks c JOIN public.catalogs k ON k.id = c.catalog_id
  WHERE c.fts @@ websearch_to_tsquery('simple', q) OR c.content ILIKE '%' || q || '%'
  ORDER BY score DESC LIMIT greatest(1, least(coalesce(lim, 8), 50));
$$;
REVOKE EXECUTE ON FUNCTION public.search_catalog_chunks(text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_catalog_chunks(text, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.acts_review_after_done() FROM public, anon, authenticated;
ALTER TABLE public.acts_engineers ADD COLUMN IF NOT EXISTS added_via text;
ALTER TABLE public.acts_engineers ADD COLUMN IF NOT EXISTS extra_locations text[] DEFAULT '{}'::text[] NOT NULL;
CREATE TABLE public.acts_options ("kind" text NOT NULL, "value" text NOT NULL, "created_at" timestamptz DEFAULT now() NOT NULL, PRIMARY KEY ("kind","value"));
GRANT ALL ON public.acts_options TO service_role;
ALTER TABLE public.acts_options ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.study_sms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  phone text NOT NULL,
  customer text,
  status text NOT NULL DEFAULT 'pending',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.study_sms TO service_role;
ALTER TABLE public.study_sms ENABLE ROW LEVEL SECURITY;
CREATE INDEX study_sms_phone_created_idx ON public.study_sms (phone, created_at DESC);

CREATE TABLE public.user_team (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_team_phone_key UNIQUE (phone)
);
GRANT ALL ON public.user_team TO service_role;
ALTER TABLE public.user_team ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ADD COLUMN created_by_team_id uuid REFERENCES public.user_team(id) ON DELETE SET NULL;
CREATE INDEX quotes_created_by_team_idx ON public.quotes(created_by_team_id);

ALTER TABLE public.quotes ADD COLUMN created_via text;

ALTER TABLE public.study_sms ADD COLUMN kind text NOT NULL DEFAULT 'system';
ALTER TABLE public.study_sms ADD COLUMN send_after timestamptz;
CREATE INDEX study_sms_due_idx ON public.study_sms (send_after) WHERE status = 'pending' AND send_after IS NOT NULL;


CREATE TABLE public.monitored_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  brand text NOT NULL DEFAULT '',
  station_id text NOT NULL DEFAULT '',
  serial text NOT NULL DEFAULT '',
  expected_daily_kwh numeric,
  tariff_per_kwh numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  sms_alerts boolean NOT NULL DEFAULT false,
  weekly_report boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.monitored_systems TO service_role;
ALTER TABLE public.monitored_systems ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.noc_presentations (
  id text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.noc_presentations TO service_role;
ALTER TABLE public.noc_presentations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_noc_metadata (
  system_id uuid NOT NULL,
  city text,
  vital boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  PRIMARY KEY (system_id)
);
GRANT ALL ON public.station_noc_metadata TO service_role;
ALTER TABLE public.station_noc_metadata ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_portal_links (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.station_portal_links TO service_role;
ALTER TABLE public.station_portal_links ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_reports (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.station_reports TO service_role;
ALTER TABLE public.station_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS file_sha256 text;
ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS source_id text;
ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS source_rev text;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS app_chat boolean NOT NULL DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS support_mode boolean NOT NULL DEFAULT false;

CREATE SEQUENCE IF NOT EXISTS public.system_readings_id_seq;
CREATE TABLE public.customer_push_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone text NOT NULL, token text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.support_devices (device_id text PRIMARY KEY,phone text NOT NULL,name text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.system_alerts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), system_id uuid NOT NULL, kind text NOT NULL, detail text NOT NULL DEFAULT '', opened_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
CREATE TABLE public.system_daily (system_id uuid NOT NULL, day date NOT NULL,pv_kwh numeric NOT NULL DEFAULT 0,expected_kwh numeric,empty_at timestamptz,PRIMARY KEY(system_id,day));
CREATE TABLE public.system_readings (id bigint PRIMARY KEY DEFAULT nextval('public.system_readings_id_seq'),system_id uuid NOT NULL,ts timestamptz NOT NULL,pv_kw numeric,load_kw numeric,grid_kw numeric,soc numeric,battery_v numeric,day_pv_kwh numeric,fault_codes text[] NOT NULL DEFAULT '{}',battery_kw numeric,UNIQUE(system_id,ts));
CREATE TABLE public.station_sms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),system_id uuid NOT NULL REFERENCES public.monitored_systems(id) ON DELETE CASCADE,event_key text NOT NULL UNIQUE,kind text NOT NULL,phone text NOT NULL,body text NOT NULL,status text NOT NULL DEFAULT 'pending',attempts integer NOT NULL DEFAULT 0,error text,next_attempt_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.catalog_sync_skips (source_id text PRIMARY KEY,source_rev text,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.customer_push_tokens,public.support_devices,public.system_alerts,public.system_daily,public.system_readings,public.station_sms,public.catalog_sync_skips TO service_role;
GRANT ALL ON SEQUENCE public.system_readings_id_seq TO service_role;
ALTER TABLE public.customer_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.station_sms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_sync_skips ENABLE ROW LEVEL SECURITY;
CREATE INDEX customer_push_tokens_phone_idx ON public.customer_push_tokens(phone);
CREATE INDEX system_readings_sys_ts_idx ON public.system_readings(system_id,ts DESC);
CREATE UNIQUE INDEX system_alerts_open_idx ON public.system_alerts(system_id,kind) WHERE resolved_at IS NULL;
CREATE INDEX station_sms_system_idx ON public.station_sms(system_id);
CREATE INDEX station_sms_pending_idx ON public.station_sms(status,next_attempt_at);
ALTER TABLE public.station_reports ADD COLUMN system_id uuid REFERENCES public.monitored_systems(id) ON DELETE CASCADE,ADD COLUMN week_end date,ADD COLUMN code text,ADD COLUMN snapshot jsonb,ADD COLUMN expires_at timestamptz;
CREATE UNIQUE INDEX station_reports_code_idx ON public.station_reports(code);
CREATE UNIQUE INDEX station_reports_week_idx ON public.station_reports(system_id,week_end);
CREATE INDEX station_reports_system_idx ON public.station_reports(system_id);
ALTER TABLE public.station_portal_links ADD COLUMN system_id uuid REFERENCES public.monitored_systems(id) ON DELETE CASCADE,ADD COLUMN token_hash text,ADD COLUMN customer_phone text,ADD COLUMN expires_at timestamptz,ADD COLUMN revoked_at timestamptz;
CREATE UNIQUE INDEX station_portal_links_token_idx ON public.station_portal_links(token_hash);
CREATE INDEX station_portal_links_system_idx ON public.station_portal_links(system_id,created_at DESC);
CREATE UNIQUE INDEX catalogs_source_id_key ON public.catalogs(source_id);
CREATE INDEX catalogs_file_sha256_idx ON public.catalogs(file_sha256);
CREATE TABLE public.telemetry_poll_state (id text PRIMARY KEY,last_polled_at timestamptz NOT NULL DEFAULT '-infinity');
GRANT ALL ON public.telemetry_poll_state TO service_role;
ALTER TABLE public.telemetry_poll_state ENABLE ROW LEVEL SECURITY;
INSERT INTO public.telemetry_poll_state(id) VALUES('fleet');
CREATE OR REPLACE FUNCTION public.reserve_telemetry_poll() RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ DECLARE reserved boolean; BEGIN UPDATE public.telemetry_poll_state SET last_polled_at=now() WHERE id='fleet' AND last_polled_at < now()-interval '5 minutes' RETURNING true INTO reserved; RETURN coalesce(reserved,false); END $$;
REVOKE ALL ON FUNCTION public.reserve_telemetry_poll() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_telemetry_poll() TO service_role;

CREATE TABLE public.telemetry_request_state (key text PRIMARY KEY,next_allowed_at timestamptz NOT NULL);
GRANT ALL ON public.telemetry_request_state TO service_role;
ALTER TABLE public.telemetry_request_state ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_telemetry_poll() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE accepted boolean; BEGIN INSERT INTO public.telemetry_request_state(key,next_allowed_at) VALUES ('poll',now()+interval '7 minutes') ON CONFLICT(key) DO UPDATE SET next_allowed_at=EXCLUDED.next_allowed_at WHERE telemetry_request_state.next_allowed_at<=now() RETURNING true INTO accepted; RETURN coalesce(accepted,false); END; $$;
REVOKE ALL ON FUNCTION public.reserve_telemetry_poll() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_telemetry_poll() TO service_role;
COMMENT ON TABLE public.telemetry_poll_state IS 'DEPRECATED: source uses telemetry_request_state for reservations.';
CREATE FUNCTION public.patch_noc_presentation(patch jsonb) RETURNS void LANGUAGE sql SET search_path=public AS $$ UPDATE public.noc_presentations SET settings=settings || patch,updated_at=now() WHERE id='wallboard'; $$;
REVOKE ALL ON FUNCTION public.patch_noc_presentation(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.patch_noc_presentation(jsonb) TO service_role;

ALTER TABLE public.station_portal_links ALTER COLUMN id SET DEFAULT gen_random_uuid()::text,ALTER COLUMN system_id SET NOT NULL,ALTER COLUMN token_hash SET NOT NULL,ALTER COLUMN customer_phone SET NOT NULL,ALTER COLUMN expires_at SET NOT NULL;
ALTER TABLE public.station_reports ALTER COLUMN id SET DEFAULT gen_random_uuid()::text,ALTER COLUMN system_id SET NOT NULL,ALTER COLUMN week_end SET NOT NULL,ALTER COLUMN code SET NOT NULL,ALTER COLUMN snapshot SET NOT NULL,ALTER COLUMN expires_at SET NOT NULL;

CREATE TABLE public.assistant_quote_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), state jsonb NOT NULL DEFAULT '{"answers":[]}', facts jsonb NOT NULL DEFAULT '[]', quote_id uuid REFERENCES public.quotes(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX assistant_quote_sessions_quote_idx ON public.assistant_quote_sessions(quote_id); GRANT ALL ON public.assistant_quote_sessions TO service_role; ALTER TABLE public.assistant_quote_sessions ENABLE ROW LEVEL SECURITY; CREATE TABLE public.assistant_study_requests (code text PRIMARY KEY, session_id uuid NOT NULL UNIQUE REFERENCES public.assistant_quote_sessions(id), storage_path text NOT NULL, ready boolean NOT NULL DEFAULT false, recipient text, inbound_id text UNIQUE, send_after timestamptz, status text NOT NULL DEFAULT 'awaiting_code', provider_id text, error text, created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX assistant_study_session_idx ON public.assistant_study_requests(session_id); CREATE INDEX assistant_study_due_idx ON public.assistant_study_requests(status,send_after); GRANT ALL ON public.assistant_study_requests TO service_role; ALTER TABLE public.assistant_study_requests ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.finish_assistant_quote(session_key uuid, quote_lines jsonb, quote_notes text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE existing uuid; qid uuid; num text; BEGIN SELECT quote_id INTO existing FROM public.assistant_quote_sessions WHERE id=session_key FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Session unavailable'; END IF; IF existing IS NOT NULL THEN SELECT quote_no INTO num FROM public.quotes WHERE id=existing; RETURN num; END IF; INSERT INTO public.quotes(customer_name,phone,city,notes,items,total,created_via) VALUES(NULL,NULL,NULL,quote_notes,quote_lines,(SELECT sum((x->>'price')::numeric*(x->>'qty')::numeric) FROM jsonb_array_elements(quote_lines) x),'customer') RETURNING id,quote_no INTO qid,num; UPDATE public.assistant_quote_sessions SET quote_id=qid WHERE id=session_key; RETURN num; END $$; REVOKE ALL ON FUNCTION public.finish_assistant_quote(uuid,jsonb,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.finish_assistant_quote(uuid,jsonb,text) TO service_role;

ALTER TABLE public.assistant_quote_sessions ADD COLUMN conversation_context jsonb NOT NULL DEFAULT '{}', ADD COLUMN revision_key text; CREATE UNIQUE INDEX assistant_quote_revision_key_idx ON public.assistant_quote_sessions(revision_key) WHERE revision_key IS NOT NULL; CREATE FUNCTION public.finish_assistant_quote_revision(session_key uuid, expected_updated timestamptz, quote_lines jsonb, quote_notes text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE existing uuid; stamp timestamptz; qid uuid; num text; BEGIN SELECT quote_id, updated_at INTO existing, stamp FROM public.assistant_quote_sessions WHERE id=session_key FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Session unavailable'; END IF; IF stamp IS DISTINCT FROM expected_updated THEN RAISE EXCEPTION 'Session changed'; END IF; IF existing IS NOT NULL THEN SELECT quote_no INTO num FROM public.quotes WHERE id=existing; RETURN num; END IF; INSERT INTO public.quotes(customer_name,phone,city,notes,items,total,created_via) VALUES(NULL,NULL,NULL,quote_notes,quote_lines,(SELECT sum((x->>'price')::numeric*(x->>'qty')::numeric) FROM jsonb_array_elements(quote_lines) x),'customer') RETURNING id,quote_no INTO qid,num; UPDATE public.assistant_quote_sessions SET quote_id=qid WHERE id=session_key; RETURN num; END $$; REVOKE ALL ON FUNCTION public.finish_assistant_quote_revision(uuid,timestamptz,jsonb,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.finish_assistant_quote_revision(uuid,timestamptz,jsonb,text) TO service_role;

ALTER TABLE public.assistant_quote_sessions ADD CONSTRAINT assistant_quote_revision_key_unique UNIQUE (revision_key);

CREATE TABLE public.customer_document_requests (code text PRIMARY KEY, fingerprint text NOT NULL UNIQUE, quote_id uuid REFERENCES public.quotes(id), kind text NOT NULL CHECK (kind IN ('quote','catalogs','pvsyst','sld','feas')), snapshot jsonb NOT NULL, recipient text, inbound_id text, send_after timestamptz, storage_path text NOT NULL, ready boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'prepared' CHECK (status IN ('prepared','queued','sending','accepted','failed')), provider_id text, error text, created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX customer_document_requests_quote_idx ON public.customer_document_requests(quote_id); CREATE INDEX customer_document_requests_due_idx ON public.customer_document_requests(status,send_after); GRANT ALL ON public.customer_document_requests TO service_role; ALTER TABLE public.customer_document_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service manages customer documents" ON storage.objects FOR ALL TO service_role USING (bucket_id = 'customer-documents') WITH CHECK (bucket_id = 'customer-documents');
CREATE POLICY "Service manages imported ACTES files" ON storage.objects FOR ALL TO service_role USING (bucket_id IN ('study-files','crm-attachments','catalogs')) WITH CHECK (bucket_id IN ('study-files','crm-attachments','catalogs'));
CREATE OR REPLACE FUNCTION public.claim_telemetry_poll(p_manual boolean, p_lock_until timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM pg_advisory_xact_lock(918273645);
IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key='poll-running' AND next_allowed_at>now()) THEN RETURN false; END IF;
IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key=CASE WHEN p_manual THEN 'poll-manual' ELSE 'poll' END AND next_allowed_at>now()) THEN RETURN false; END IF;
INSERT INTO public.telemetry_request_state(key,next_allowed_at) VALUES ('poll-running',p_lock_until),('poll',now()+interval '4 minutes'),('poll-manual',now()+interval '1 minute') ON CONFLICT(key) DO UPDATE SET next_allowed_at=EXCLUDED.next_allowed_at;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.claim_telemetry_poll(boolean,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_telemetry_poll(boolean,timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.release_telemetry_poll(p_lock_until timestamptz) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ DELETE FROM public.telemetry_request_state WHERE key='poll-running' AND next_allowed_at=p_lock_until; $$;
REVOKE ALL ON FUNCTION public.release_telemetry_poll(timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_telemetry_poll(timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.reserve_telemetry_poll() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE accepted boolean; BEGIN INSERT INTO public.telemetry_request_state(key,next_allowed_at) VALUES ('poll',now()+interval '4 minutes') ON CONFLICT(key) DO UPDATE SET next_allowed_at=EXCLUDED.next_allowed_at WHERE telemetry_request_state.next_allowed_at<=now() RETURNING true INTO accepted; RETURN coalesce(accepted,false); END; $$;
CREATE OR REPLACE FUNCTION public.reserve_telemetry_poll() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.claim_telemetry_poll(false, now()+interval '4 minutes'); $$;
REVOKE ALL ON FUNCTION public.reserve_telemetry_poll() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_telemetry_poll() TO service_role;
CREATE OR REPLACE FUNCTION public.claim_telemetry_poll(p_manual boolean, p_lock_until timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM pg_advisory_xact_lock(918273645);
IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key='poll-running' AND next_allowed_at>now()) THEN RETURN false; END IF;
IF EXISTS (SELECT 1 FROM public.telemetry_request_state WHERE key=CASE WHEN p_manual THEN 'poll-manual' ELSE 'poll' END AND next_allowed_at>now()) THEN RETURN false; END IF;
INSERT INTO public.telemetry_request_state(key,next_allowed_at) VALUES ('poll-running',p_lock_until),('poll-manual',now()+interval '1 minute') ON CONFLICT(key) DO UPDATE SET next_allowed_at=EXCLUDED.next_allowed_at;
IF NOT p_manual THEN INSERT INTO public.telemetry_request_state(key,next_allowed_at) VALUES ('poll',now()+interval '4 minutes') ON CONFLICT(key) DO UPDATE SET next_allowed_at=EXCLUDED.next_allowed_at; END IF;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.claim_telemetry_poll(boolean,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_telemetry_poll(boolean,timestamptz) TO service_role;
CREATE TABLE public.migration_user_identities (original_user_id uuid PRIMARY KEY REFERENCES public.user_team(id) ON DELETE CASCADE, email text NOT NULL UNIQUE, auth_user_id uuid UNIQUE, linked_at timestamptz);
GRANT ALL ON public.migration_user_identities TO service_role;
ALTER TABLE public.migration_user_identities ENABLE ROW LEVEL SECURITY;
CREATE INDEX migration_identity_auth_idx ON public.migration_user_identities(auth_user_id);
COMMENT ON TABLE public.migration_user_identities IS 'Server-controlled original team identity mapping; populated only from reviewed owner exports. No client read or write access.';
CREATE TABLE public.actes_record_import_staging (table_name text NOT NULL, row_index integer NOT NULL, payload jsonb NOT NULL, PRIMARY KEY(table_name,row_index)); GRANT ALL ON public.actes_record_import_staging TO service_role; ALTER TABLE public.actes_record_import_staging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ADD COLUMN cloud_system_id uuid REFERENCES public.monitored_systems(id) ON DELETE SET NULL;
CREATE INDEX messages_cloud_system_id_idx ON public.messages(cloud_system_id,created_at);
CREATE OR REPLACE FUNCTION public.send_cloud_support(p_id uuid,p_phone text,p_system uuid,p_text text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.customers; s public.monitored_systems; prior public.messages;
BEGIN
SELECT * INTO s FROM public.monitored_systems WHERE id=p_system AND customer_phone=p_phone;
IF NOT FOUND THEN RAISE EXCEPTION 'Unauthorized'; END IF;
INSERT INTO public.customers(phone,name) VALUES(p_phone,s.customer_name) ON CONFLICT(phone) DO NOTHING;
SELECT * INTO c FROM public.customers WHERE phone=p_phone FOR UPDATE;
SELECT * INTO prior FROM public.messages WHERE id=p_id;
IF FOUND THEN
IF prior.customer_id<>c.id OR prior.cloud_system_id IS DISTINCT FROM p_system OR prior.text<>p_text THEN RAISE EXCEPTION 'Unauthorized'; END IF;
RETURN false;
END IF;
INSERT INTO public.messages(id,customer_id,direction,kind,text,cloud_system_id) VALUES(p_id,c.id,'customer','text',p_text,p_system);
UPDATE public.customers SET app_chat=true,support_mode=true,unread=unread+1,last_message=p_text,last_at=now(),deleted_at=CASE WHEN blocked THEN deleted_at ELSE NULL END WHERE id=c.id;
IF NOT EXISTS(SELECT 1 FROM public.support_tickets WHERE customer_id=c.id AND device=p_system::text AND status<>'resolved') THEN
INSERT INTO public.support_tickets(customer_id,phone,name,device,issue_type,description) VALUES(c.id,p_phone,coalesce(c.name,s.customer_name),p_system::text,'محادثة ACTES Cloud',coalesce(s.customer_name,s.station_id)||' · '||s.station_id||E'\n'||p_text);
END IF;
RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.send_cloud_support(uuid,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.send_cloud_support(uuid,text,uuid,text) TO service_role;
CREATE TABLE public.cloud_verifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),phone text NOT NULL,code_hash text NOT NULL,expires_at timestamptz NOT NULL,consumed_at timestamptz,attempts integer NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.cloud_verifications TO service_role;
ALTER TABLE public.cloud_verifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX cloud_verifications_phone_created_idx ON public.cloud_verifications(phone,created_at DESC);
CREATE OR REPLACE FUNCTION public.consume_cloud_verification(p_id uuid,p_hash text) RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v public.cloud_verifications;
BEGIN
SELECT * INTO v FROM public.cloud_verifications WHERE id=p_id FOR UPDATE;
IF NOT FOUND OR v.consumed_at IS NOT NULL OR v.expires_at<=now() OR v.attempts>=5 THEN RETURN NULL; END IF;
UPDATE public.cloud_verifications SET attempts=attempts+1 WHERE id=p_id;
IF v.code_hash<>p_hash THEN RETURN NULL; END IF;
UPDATE public.cloud_verifications SET consumed_at=now() WHERE id=p_id;
RETURN v.phone;
END $$;
REVOKE ALL ON FUNCTION public.consume_cloud_verification(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_cloud_verification(uuid,text) TO service_role;
ALTER TABLE public.cloud_verifications ADD COLUMN requester_hash text;
CREATE INDEX cloud_verifications_requester_created_idx ON public.cloud_verifications(requester_hash,created_at);
CREATE INDEX cloud_verifications_created_idx ON public.cloud_verifications(created_at);
CREATE OR REPLACE FUNCTION public.reserve_cloud_verification(p_id uuid,p_phone text,p_hash text,p_requester text) RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
PERFORM pg_advisory_xact_lock(91834652);
IF p_phone IS NULL OR p_hash IS NULL OR p_requester IS NULL OR p_phone !~ '^967(77|78|71|70|73)[0-9]{7}$' OR length(p_hash)<>64 OR length(p_requester)<>64 THEN RETURN 'invalid'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.monitored_systems WHERE customer_phone=p_phone) THEN RETURN 'unlinked'; END IF;
IF EXISTS(SELECT 1 FROM public.cloud_verifications WHERE phone=p_phone AND created_at>now()-interval '60 seconds') THEN RETURN 'cooldown'; END IF;
IF (SELECT count(*) FROM public.cloud_verifications WHERE phone=p_phone AND created_at>now()-interval '1 hour')>=3 OR (SELECT count(*) FROM public.cloud_verifications WHERE requester_hash=p_requester AND created_at>now()-interval '1 hour')>=5 OR (SELECT count(*) FROM public.cloud_verifications WHERE created_at>now()-interval '1 hour')>=30 OR (SELECT count(*) FROM public.cloud_verifications WHERE created_at>now()-interval '24 hours')>=60 THEN RETURN 'limited'; END IF;
UPDATE public.cloud_verifications SET consumed_at=now() WHERE phone=p_phone AND consumed_at IS NULL;
INSERT INTO public.cloud_verifications(id,phone,code_hash,expires_at,requester_hash) VALUES(p_id,p_phone,p_hash,now()+interval '5 minutes',p_requester);
RETURN 'reserved';
END $$;
REVOKE ALL ON FUNCTION public.reserve_cloud_verification(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_cloud_verification(uuid,text,text,text) TO service_role;
CREATE TABLE public.cloud_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone text NOT NULL UNIQUE, username text NOT NULL, display_name text NOT NULL, account_type text NOT NULL DEFAULT 'owner', password_hash text NOT NULL, session_version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.cloud_accounts TO service_role;
ALTER TABLE public.cloud_accounts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.cloud_login_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone_hash text NOT NULL, requester_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.cloud_login_attempts TO service_role;
ALTER TABLE public.cloud_login_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX cloud_login_phone_idx ON public.cloud_login_attempts(phone_hash,created_at);
CREATE INDEX cloud_login_requester_idx ON public.cloud_login_attempts(requester_hash,created_at);
CREATE OR REPLACE FUNCTION public.reserve_cloud_login(p_phone text,p_requester text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
PERFORM pg_advisory_xact_lock(91834653);
IF length(p_phone)<>64 OR length(p_requester)<>64 THEN RETURN false; END IF;
IF (SELECT count(*) FROM public.cloud_login_attempts WHERE phone_hash=p_phone AND created_at>now()-interval '15 minutes')>=5 OR (SELECT count(*) FROM public.cloud_login_attempts WHERE requester_hash=p_requester AND created_at>now()-interval '15 minutes')>=10 THEN RETURN false; END IF;
INSERT INTO public.cloud_login_attempts(phone_hash,requester_hash) VALUES(p_phone,p_requester); RETURN true; END $$;
REVOKE ALL ON FUNCTION public.reserve_cloud_login(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_cloud_login(text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.save_cloud_account(p_phone text,p_hash text,p_username text,p_name text,p_type text,p_mode text) RETURNS integer LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v integer; BEGIN
PERFORM pg_advisory_xact_lock(hashtext(p_phone));
IF NOT EXISTS(SELECT 1 FROM public.monitored_systems WHERE customer_phone=p_phone) OR p_type NOT IN ('owner','installer') OR p_mode NOT IN ('register','reset') THEN RAISE EXCEPTION 'Invalid account'; END IF;
IF p_mode='register' THEN INSERT INTO public.cloud_accounts(phone,username,display_name,account_type,password_hash) VALUES(p_phone,p_username,p_name,p_type,p_hash) RETURNING session_version INTO v;
ELSE UPDATE public.cloud_accounts SET password_hash=p_hash,session_version=session_version+1 WHERE phone=p_phone RETURNING session_version INTO v; IF v IS NULL THEN RAISE EXCEPTION 'Account unavailable'; END IF; END IF; RETURN v; END $$;
REVOKE ALL ON FUNCTION public.save_cloud_account(text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_cloud_account(text,text,text,text,text,text) TO service_role;CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON public.customers(phone);
