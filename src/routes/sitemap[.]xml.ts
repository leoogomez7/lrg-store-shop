import { createFileRoute } from "@tanstack/react-router";
import { brandList } from "@/config/brands";
import { canonicalUrl } from "@/lib/seo";
import { buildPublicProductPath } from "@/lib/product-slug";
import { catalogService } from "@/services/catalog.service";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const products = await catalogService.listCatalogSummaries();
        const validBrands = new Set(brandList.map((brand) => brand.slug));
        const publicPaths = [
          "/",
          "/sectores",
          "/resenas",
          ...brandList.map((brand) => `/${brand.slug}/productos`),
          ...products
            .filter((product) => Boolean(product.slug) && validBrands.has(product.brand))
            .map((product) =>
              buildPublicProductPath({
                brand: product.brand,
                name: product.name,
                variantName: product.variantName,
              }),
            ),
        ];
        const uniqueUrls = Array.from(new Set(publicPaths.map(canonicalUrl)));
        const xmlUrls = uniqueUrls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n");
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlUrls}\n</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=0, s-maxage=60",
          },
        });
      },
    },
  },
});
