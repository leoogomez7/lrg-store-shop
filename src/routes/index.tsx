import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "./productos";
import { applyAdminSettings, refreshBrandData } from "@/config/brands";
import { catalogQueries } from "@/services/catalog.service";

export const Route = createFileRoute("/")({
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
        content: "Explorá todos los productos del ecosistema LRG Store Shop.",
      },
    ],
    links: [{ rel: "icon", href: "/LRG Store Shop PNG.png", type: "image/png" }],
  }),
  component: HomePage,
});

function HomePage() {
  const { settings } = Route.useLoaderData();
  return <CatalogPage search={{}} settings={settings} />;
}
