import { createFileRoute } from "@tanstack/react-router";
import { SectorsContent } from "@/components/sectors-content";
import { canonicalUrl } from "@/lib/seo";

export const Route = createFileRoute("/sectores")({
  head: () => ({
    meta: [
      { title: "Elegí tu sector — LRG Store Shop" },
      {
        name: "description",
        content:
          "Arcade para gaming, Scents para perfumería árabe y Web Developer para software. Cada sector con su propia identidad y catálogo.",
      },
      { property: "og:title", content: "Elegí tu sector — LRG Store Shop" },
      {
        property: "og:description",
        content: "Tres sectores independientes dentro del negocio LRG Store Shop.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Elegí tu sector — LRG Store Shop" },
      {
        name: "twitter:description",
        content: "Tres sectores independientes dentro del negocio LRG Store Shop.",
      },
      { name: "robots", content: "index,follow" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/sectores") }],
  }),
  component: SectorsContent,
});
