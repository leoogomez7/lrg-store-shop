import { useRouterState } from "@tanstack/react-router";
import { getBrand } from "@/config/brands";
import {
  isCatalogImageWarmupComplete,
  ProductCatalogLoadingScreen,
} from "@/components/common/product-visual";

export function CatalogRouteLoading() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const brand = getBrand(pathname.split("/").filter(Boolean)[0] ?? "");

  if (isCatalogImageWarmupComplete()) return null;

  return <ProductCatalogLoadingScreen loaded={0} total={0} brandSlug={brand?.slug} />;
}
