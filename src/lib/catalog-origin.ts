export type CatalogOrigin = "all" | "brand";

export function getCatalogOrigin(
  pathname: string,
  brandSlug: string,
  previousOrigin?: CatalogOrigin,
): CatalogOrigin | undefined {
  if (pathname === "/" || pathname === "/productos") return "all";
  if (pathname === `/${brandSlug}/productos`) return "brand";
  return previousOrigin;
}
