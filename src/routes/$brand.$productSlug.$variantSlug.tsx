import { createFileRoute, notFound } from "@tanstack/react-router";
import { getBrand } from "@/config/brands";
import { CatalogRouteLoading } from "@/components/common/catalog-route-loading";
import { normalizeProductSlugSegment } from "@/lib/product-slug";
import { canonicalUrl } from "@/lib/seo";
import { catalogQueries } from "@/services/catalog.service";

export const Route = createFileRoute("/$brand/$productSlug/$variantSlug")({
  pendingComponent: CatalogRouteLoading,
  pendingMs: 0,
  pendingMinMs: 0,
  loader: async ({ params, context }) => {
    const brand = getBrand(params.brand);
    if (!brand) throw notFound();

    const product = await context.queryClient.ensureQueryData(
      catalogQueries.detailByProductSlug(brand.slug, params.productSlug, params.variantSlug),
    );
    if (!product) throw notFound();
    const variant = product.variants?.find(
      (candidate) => normalizeProductSlugSegment(candidate.name) === params.variantSlug,
    );
    if (!variant || variant.hidden) throw notFound();

    return {
      name: product.name,
      description: variant.description?.trim() || product.description,
      brandSlug: brand.slug,
      productSlug: params.productSlug,
      variantSlug: params.variantSlug,
      favicon: brand.favicon,
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Producto no disponible" }, { name: "robots", content: "noindex" }],
      };
    }

    const title = `${loaderData.name} | LRG Store Shop`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { name: "robots", content: "index,follow" },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: loaderData.description },
      ],
      links: [
        {
          rel: "canonical",
          href: canonicalUrl(
            `/${encodeURIComponent(loaderData.brandSlug)}/${encodeURIComponent(loaderData.productSlug)}/${encodeURIComponent(loaderData.variantSlug)}`,
          ),
        },
        { rel: "icon", href: loaderData.favicon ?? "/favicon.png", type: "image/png" },
      ],
    };
  },
  component: EmptyProductVariantRoute,
});

function EmptyProductVariantRoute() {
  return null;
}
