import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getBrand } from "@/config/brands";
import {
  buildPublicProductPath,
  getProductVariantIdentityFromPublicSlug,
} from "@/lib/product-slug";
import { catalogQueries } from "@/services/catalog.service";

export const Route = createFileRoute("/$brand/producto/$slug")({
  loader: async ({ params, context }) => {
    const brand = getBrand(params.brand);
    if (!brand) throw notFound();

    const product = await context.queryClient.ensureQueryData(
      catalogQueries.detail(brand.slug, params.slug),
    );
    if (!product) throw notFound();

    const variantId = getProductVariantIdentityFromPublicSlug(params.slug);
    const variant = product.variants?.find((candidate) => candidate.id === variantId);
    throw redirect({
      href: buildPublicProductPath({
        brand: brand.slug,
        name: product.name,
        variantName: variant?.name,
      }),
    });
  },
});
