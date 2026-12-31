import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "./productos";
import { CatalogRouteLoading } from "@/components/common/catalog-route-loading";
import { applyAdminSettings, refreshBrandData } from "@/config/brands";
import { catalogQueries } from "@/services/catalog.service";
import { canonicalUrl } from "@/lib/seo";

export const Route = createFileRoute("/")({
  pendingComponent: CatalogRouteLoading,
  pendingMs: 0,
  pendingMinMs: 0,
  loader: async ({ context }) => {
    const [settings] = await Promise.all([
      context.queryClient.ensureQueryData(catalogQueries.settings()),
      context.queryClient.ensureQueryData(catalogQueries.catalogSummaries()),
    ]);
    applyAdminSettings(settings);
    refreshBrandData();
    return { settings };
  },
  head: () => ({
    meta: [
      { title: "LRG Store Shop" },
      {
        name: "description",
        content:
          "Comprá productos de gaming, perfumería árabe y diseño web en LRG Store Shop. Explorá nuestras tiendas y encontrá lo que buscás.",
      },
      { name: "robots", content: "index,follow" },
      { property: "og:title", content: "LRG Store Shop" },
      {
        property: "og:description",
        content:
          "Comprá productos de gaming, perfumería árabe y diseño web en LRG Store Shop. Explorá nuestras tiendas y encontrá lo que buscás.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "LRG Store Shop" },
      {
        name: "twitter:description",
        content:
          "Comprá productos de gaming, perfumería árabe y diseño web en LRG Store Shop. Explorá nuestras tiendas y encontrá lo que buscás.",
      },
    ],
    links: [
      { rel: "canonical", href: canonicalUrl("/") },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { settings } = Route.useLoaderData();
  return <CatalogPage search={{}} settings={settings} />;
}
