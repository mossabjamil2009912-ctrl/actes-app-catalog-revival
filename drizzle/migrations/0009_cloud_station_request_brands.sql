ALTER TABLE public.cloud_station_requests DROP CONSTRAINT IF EXISTS cloud_station_requests_brand_check;
ALTER TABLE public.cloud_station_requests ADD CONSTRAINT cloud_station_requests_brand_check CHECK (brand IN ('solis','deye','huawei','lipower','sunsynk'));
