GRANT SELECT ON public.catalog_profiles, public.catalog_chunks TO anon, authenticated;
CREATE POLICY "public indexed profiles" ON public.catalog_profiles FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.catalogs c WHERE c.id = catalog_profiles.catalog_id));
CREATE POLICY "public indexed pages" ON public.catalog_chunks FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.catalogs c WHERE c.id = catalog_chunks.catalog_id));
GRANT EXECUTE ON FUNCTION public.search_catalogs(text), public.search_chunks(text, integer), public.match_chunks(extensions.vector, integer), public.match_profiles(extensions.vector, integer) TO anon, authenticated;
CREATE INDEX catalog_chunks_export_order_idx ON public.catalog_chunks(catalog_id,id);
CREATE INDEX catalogs_created_id_idx ON public.catalogs(created_at DESC,id);
COMMENT ON TABLE public.app_settings IS 'Imported catalog settings; public origin overrides are not used in the unified application';