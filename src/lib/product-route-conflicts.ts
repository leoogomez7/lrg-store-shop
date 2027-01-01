import type { Product } from "@/data/products";
import { buildPublicProductPath } from "@/lib/product-slug";

type RouteProduct = Pick<Product, "id" | "brand" | "name" | "variants">;

type ProductRoute = {
  path: string;
  variantName?: string;
};

function getProductRoutes(product: RouteProduct): ProductRoute[] {
  if (!product.variants?.length) {
    return [{ path: buildPublicProductPath({ brand: product.brand, name: product.name }) }];
  }

  return product.variants
    .filter((variant) => !variant.hidden)
    .map((variant) => ({
      path: buildPublicProductPath({
        brand: product.brand,
        name: product.name,
        variantName: variant.name,
      }),
      variantName: variant.name,
    }));
}

export function findProductRouteConflict(
  candidate: RouteProduct,
  existingProducts: RouteProduct[],
  excludedProductId?: string,
) {
  const candidateRoutes = new Map(
    getProductRoutes(candidate).map((route) => [route.path, route.variantName]),
  );

  for (const product of existingProducts) {
    if (product.id === excludedProductId || product.brand !== candidate.brand) continue;

    for (const route of getProductRoutes(product)) {
      if (candidateRoutes.has(route.path)) {
        return { productName: product.name, variantName: route.variantName };
      }
    }
  }

  return null;
}
