CREATE TYPE public.social_role AS ENUM ('admin','publisher','editor');

CREATE TABLE public.social_user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, role public.social_role NOT NULL, UNIQUE(user_id,role));
CREATE TABLE public.social_workspace_settings (id boolean PRIMARY KEY DEFAULT true, timezone text, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.social_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), platform text NOT NULL, name text NOT NULL, destination text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'setup_required', created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_accounts_platform_idx ON public.social_accounts(platform);
CREATE TABLE public.social_posts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_by uuid NOT NULL, content text NOT NULL DEFAULT '', platforms text[] NOT NULL DEFAULT '{}', variants jsonb NOT NULL DEFAULT '{}', media_ids uuid[] NOT NULL DEFAULT '{}', account_ids uuid[] NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'draft', scheduled_at timestamptz, results jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_posts_created_at_idx ON public.social_posts(created_at DESC);
CREATE INDEX social_posts_status_scheduled_idx ON public.social_posts(status,scheduled_at);
CREATE TABLE public.social_media_assets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_by uuid NOT NULL, name text NOT NULL, path text NOT NULL UNIQUE, mime_type text NOT NULL, size_bytes bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_media_assets_created_at_idx ON public.social_media_assets(created_at DESC);
CREATE TABLE public.social_publish_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE, account_id uuid REFERENCES public.social_accounts(id) ON DELETE SET NULL, platform text NOT NULL, state text NOT NULL, message text NOT NULL DEFAULT '', provider_id text, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_publish_attempts_post_id_idx ON public.social_publish_attempts(post_id);
CREATE INDEX social_publish_attempts_account_id_idx ON public.social_publish_attempts(account_id);
CREATE TABLE public.social_login_limits (key text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0);

REVOKE ALL ON public.social_user_roles, public.social_workspace_settings, public.social_accounts, public.social_posts, public.social_media_assets, public.social_publish_attempts, public.social_login_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.social_user_roles, public.social_workspace_settings, public.social_accounts, public.social_posts, public.social_media_assets, public.social_publish_attempts, public.social_login_limits TO service_role;
ALTER TABLE public.social_user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_publish_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_login_limits ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.social_has_role(_user_id uuid,_role public.social_role) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.social_user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE ALL ON FUNCTION public.social_has_role(uuid,public.social_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.social_has_role(uuid,public.social_role) TO service_role;
CREATE FUNCTION public.social_is_member(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.social_user_roles WHERE user_id=_user_id) $$;
REVOKE ALL ON FUNCTION public.social_is_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.social_is_member(uuid) TO service_role;
CREATE FUNCTION public.consume_social_login_attempt(_key text) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer;
BEGIN
INSERT INTO public.social_login_limits(key,window_start,attempts) VALUES (_key,now(),1)
ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN social_login_limits.window_start < now() - interval '15 minutes' THEN 1 ELSE social_login_limits.attempts + 1 END,
window_start = CASE WHEN social_login_limits.window_start < now() - interval '15 minutes' THEN now() ELSE social_login_limits.window_start END
RETURNING attempts INTO n;
RETURN n <= 10;
END; $$;
REVOKE ALL ON FUNCTION public.consume_social_login_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_social_login_attempt(text) TO service_role;

INSERT INTO public.social_user_roles(user_id,role) VALUES ('00000000-0000-4000-8000-00000000ac7e','publisher'), ('00000000-0000-4000-8000-00000000ad31','admin');
INSERT INTO public.social_workspace_settings(id,timezone) VALUES (true,'Asia/Aden');