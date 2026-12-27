import { queryOptions } from "@tanstack/react-query";
import { listCatalogs } from "./catalog.functions";
import { fetchWithCatalogSnapshot } from "./catalog-snapshot";
export const catalogListQuery = queryOptions({ queryKey: ["catalogs"], queryFn: () => fetchWithCatalogSnapshot("catalogs-list", () => listCatalogs()) });
