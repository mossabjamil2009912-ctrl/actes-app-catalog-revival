-- ACTES Cloud email accounts keep their own password; the app checks it, no outside sign-in service.
ALTER TABLE public.cloud_users
  ADD COLUMN IF NOT EXISTS password_hash text
  CHECK (password_hash IS NULL OR password_hash ~ '^pbkdf2:[a-f0-9]{32}:[a-f0-9]{64}$');
ALTER TABLE public.cloud_users ALTER COLUMN id SET DEFAULT gen_random_uuid();
REVOKE ALL ON public.cloud_users FROM anon, authenticated;
REVOKE ALL ON public.cloud_station_access FROM anon, authenticated;
REVOKE ALL ON public.cloud_station_requests FROM anon, authenticated;
REVOKE ALL ON public.desk_device_login_limits FROM anon, authenticated;
