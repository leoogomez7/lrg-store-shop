import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Star } from "lucide-react";
import { useState } from "react";
import { BrandFooter } from "@/components/layout/brand-footer";
import { BrandHeader } from "@/components/layout/brand-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { webDesignConfig } from "@/config/brands/web-developer.config";
import { canonicalUrl } from "@/lib/seo";

const reviews = [
  {
    name: "Walter Victor Ramirez",
    title: "Mí opinión es buena ya que el producto es recomendable.",
    text: "Mí opinión es buena ya que el producto es súper económico y funciona muy bien.",
    rating: 5,
    date: "28 de octubre de 2022",
  },
  {
    name: "Diizr _",
    title: "Sencillo, rápido y confiable",
    text: "Muy buena mi experiencia comprando, siempre atento ante cualquier consulta.",
    rating: 5,
    date: "3 de septiembre de 2023",
  },
  {
    name: "Guille",
    title: "Muy confiable",
    text: "Es un sitio confiable, ya hice varias compras y no tuve problemas.",
    rating: 5,
    date: "29 de septiembre de 2023",
  },
  {
    name: "Alejandro Rouseau",
    title: "Ya es la 3er cuenta que compro",
    text: "Ya es la 3er cuenta que compro y como siempre excelente.",
    rating: 5,
    date: "4 de junio de 2024",
  },
  {
    name: "itzdragonsyt",
    title: "Explendido",
    text: "Fue una experiencia bastante buena y el juego me llegó muy rápido.",
    rating: 5,
    date: "22 de febrero de 2025",
  },
  {
    name: "Ricardo Erazo",
    title: "Muy buen servicio",
    text: "Muy buen servicio, entrega a tiempo.",
    rating: 4,
    date: "14 de agosto de 2025",
  },
  {
    name: "itzdragonsyt",
    title: "Excelente servicio muy recomendable",
    text: "Excelente servicio, muy recomendable siempre compro aquí.",
    rating: 5,
    date: "27 de enero de 2026",
  },
];

const trustpilotUrl = "https://es.trustpilot.com/review/psplusargentinaps4.empretienda.com.ar";
const trustpilotEvaluateUrl =
  "https://es.trustpilot.com/evaluate/psplusargentinaps4.empretienda.com.ar";

export const Route = createFileRoute("/resenas")({
  head: () => ({
    meta: [
      { title: "Reseñas | LRG Store Shop" },
      { name: "description", content: "Opiniones verificadas de clientes de LRG Store Shop." },
      { name: "robots", content: "index,follow" },
      { property: "og:title", content: "Reseñas | LRG Store Shop" },
      {
        property: "og:description",
        content: "Conocé las opiniones de clientes de LRG Store Shop.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Reseñas | LRG Store Shop" },
      {
        name: "twitter:description",
        content: "Conocé las opiniones de clientes de LRG Store Shop.",
      },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/resenas") }],
  }),
  component: ReviewsPage,
});

function parseSpanishDate(date: string) {
  const months: Record<string, number> = {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    septiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12,
  };
  const [dayText, , monthText, , yearText] = date.split(" ");
  const day = Number(dayText);
  const month = months[monthText?.toLowerCase() ?? ""];
  const year = Number(yearText);
  return Number.isFinite(day) && month && Number.isFinite(year)
    ? new Date(year, month - 1, day).getTime()
    : 0;
}

function ReviewsPage() {
  const [sortBy, setSortBy] = useState("date-newest");
  const sortedReviews = [...reviews].sort((a, b) => {
    if (sortBy === "rating-highest") return b.rating - a.rating;
    if (sortBy === "rating-lowest") return a.rating - b.rating;
    const diff = parseSpanishDate(b.date) - parseSpanishDate(a.date);
    return sortBy === "date-oldest" ? -diff : diff;
  });

  return (
    <div className="theme-webdesign min-h-screen bg-background text-foreground">
      <div className="aurora-bg" />
      <div className="relative">
        <div className="flex w-full flex-col px-4 pt-16 pb-8 sm:px-6 lg:px-8">
          <BrandHeader
            brand={webDesignConfig}
            displayBrandName="LRG Store Shop"
            logoBrandSlug="store-shop"
          />

          <main className="pt-4 pb-6">
            <header>
              <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Opiniones</p>
              <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Reseñas</h1>
            </header>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">Ordenar por</span>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="h-8 w-auto min-w-10rem max-w-14rem">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date-newest">Más reciente</SelectItem>
                  <SelectItem value="date-oldest">Más antiguo</SelectItem>
                  <SelectItem value="rating-highest">Mayor puntuación</SelectItem>
                  <SelectItem value="rating-lowest">Menor puntuación</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <article className="group relative flex h-full min-h-16.5rem flex-col justify-between overflow-hidden rounded-[2rem] border border-border/60 bg-background/80 p-5">
                <div className="relative z-10 flex items-center gap-3 text-primary">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="size-4 fill-current" />
                  ))}
                </div>
                <div className="relative z-10 mt-4">
                  <h2 className="text-base font-semibold leading-tight">
                    Reseñas verificadas en Trustpilot
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    4.9/5 según clientes reales · +24 opiniones
                  </p>
                </div>
                <div className="relative z-10 mt-6 flex flex-wrap gap-2">
                  <a
                    href={trustpilotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-2xl border border-border/70 px-3 text-sm font-semibold text-primary"
                  >
                    Ver más opiniones
                    <ArrowUpRight className="size-4" />
                  </a>
                  <a
                    href={trustpilotEvaluateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-2xl border border-border/70 px-3 text-sm font-semibold text-primary"
                  >
                    Opinar sobre nosotros
                    <ArrowUpRight className="size-4" />
                  </a>
                </div>
              </article>

              {sortedReviews.map((review, index) => (
                <article
                  key={`${review.name}-${index}`}
                  className="group relative flex h-full min-h-16.5rem flex-col justify-between overflow-hidden rounded-[2rem] border border-border/60 bg-background/80 p-5"
                >
                  <div className="relative z-10 flex items-center gap-1 text-primary">
                    {Array.from({ length: review.rating }).map((_, starIndex) => (
                      <Star key={starIndex} className="size-4 fill-current" />
                    ))}
                  </div>
                  <div className="relative z-10 mt-4">
                    <h2 className="text-base font-semibold leading-tight">{review.title}</h2>
                    <p className="mt-2 text-sm text-muted-foreground">{review.text}</p>
                    <p className="mt-4 text-xs text-muted-foreground">{review.date}</p>
                  </div>
                  <p className="relative z-10 mt-4 text-sm font-medium">{review.name}</p>
                </article>
              ))}
            </div>
          </main>
        </div>
        <BrandFooter brand={webDesignConfig} section="store-shop" />
      </div>
    </div>
  );
}
