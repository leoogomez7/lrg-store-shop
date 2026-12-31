import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { ArrowUpDown, Check, Funnel, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandFooter } from "@/components/layout/brand-footer";
import { BrandHeader } from "@/components/layout/brand-header";
import { ProductCard } from "@/components/product/product-card";
import { ProductImageLoadBoundary } from "@/components/common/product-visual";
import { CatalogRouteLoading } from "@/components/common/catalog-route-loading";
import {
  ActiveFilterChips,
  ProductFilters,
  type CatalogFilters,
} from "@/components/product/product-filters";
import {
  buildDeliveryOptions,
  filterCategoriesByProducts,
  formatDeliveryTime,
  getCategoryFilterValues,
  matchesProductCategorySelection,
  matchesDeliveryOption,
  mergeBrandCategories,
  sortLabels,
} from "@/components/product/product-filter-utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { brandList, getStoreShopContact } from "@/config/brands";
import { webDesignConfig } from "@/config/brands/web-developer.config";
import { catalogQueries } from "@/services/catalog.service";
import { applyAdminSettings, refreshBrandData } from "@/config/brands";
import { productMatchesSearch } from "@/data/products";
import { getVisiblePaginationItems } from "@/lib/pagination";
import { canonicalUrl } from "@/lib/seo";

const searchSchema = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
  subcategoria: z.string().optional(),
});

export const Route = createFileRoute("/productos")({
  pendingComponent: CatalogRouteLoading,
  pendingMs: 0,
  pendingMinMs: 0,
  validateSearch: searchSchema,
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
          "Explorá todos los productos del ecosistema LRG Store Shop: gaming, perfumería árabe y diseño web.",
      },
      { property: "og:title", content: "LRG Store Shop" },
      {
        property: "og:description",
        content:
          "Explorá todos los productos del ecosistema LRG Store Shop: gaming, perfumería árabe y diseño web.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "LRG Store Shop" },
      {
        name: "twitter:description",
        content:
          "Explorá todos los productos del ecosistema LRG Store Shop: gaming, perfumería árabe y diseño web.",
      },
      { name: "robots", content: "index,follow" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/") }],
  }),
  component: ProductosPage,
});

function ProductosPage() {
  return <CatalogPage search={Route.useSearch()} settings={Route.useLoaderData().settings} />;
}

type CatalogPageProps = {
  search: z.infer<typeof searchSchema>;
  settings: Array<{ settingKey: string; settingValue: string }>;
};

export function CatalogPage({ search, settings }: CatalogPageProps) {
  const { data: products } = useSuspenseQuery({
    ...catalogQueries.catalogSummaries(),
    refetchOnMount: "always",
  });
  const [priceCurrencies, setPriceCurrencies] = useState<("ARS" | "USD")[]>(["ARS", "USD"]);
  const [brandDataVersion, setBrandDataVersion] = useState(0);

  useEffect(() => {
    applyAdminSettings(settings);
    refreshBrandData();
    const handleBrandDataUpdated = () => setBrandDataVersion((current) => current + 1);
    window.addEventListener("lrg-brand-data-updated", handleBrandDataUpdated);
    return () => window.removeEventListener("lrg-brand-data-updated", handleBrandDataUpdated);
  }, [settings]);

  const categories = useMemo(
    () =>
      filterCategoriesByProducts(
        mergeBrandCategories(brandList.flatMap((brand) => brand.categories)),
        products,
      ),
    [products, brandDataVersion],
  );
  const deliveryOptions = buildDeliveryOptions(products);
  const shippingOptions = Array.from(
    new Set(
      brandList.flatMap((brand) =>
        (brand.shipping?.methods ?? [])
          .filter((method) => method.enabled)
          .map((method) => method.name),
      ),
    ),
  );
  const paymentOptions = Array.from(
    new Set(
      brandList.flatMap((brand) =>
        (brand.paymentMethods ?? [])
          .filter((method) => method.enabled)
          .map((method) => method.name),
      ),
    ),
  );

  const catalogMaxPrice = useMemo(
    () =>
      Math.max(
        0,
        ...products
          .filter(
            (product) =>
              !priceCurrencies.length || priceCurrencies.includes(product.priceCurrency ?? "ARS"),
          )
          .map((product) => product.price),
      ),
    [products, priceCurrencies],
  );

  const priceLimit = useMemo(() => Math.max(50, catalogMaxPrice || 0), [catalogMaxPrice]);

  const [filters, setFilters] = useState<CatalogFilters>({
    search: search.q ?? "",
    categories: search.subcategoria
      ? [search.subcategoria]
      : search.categoria
        ? [search.categoria]
        : [],
    brands: [],
    priceCurrencies,
    minPrice: 0,
    maxPrice: priceLimit,
    inStockOnly: false,
    sort: "agregado-asc",
  });
  const searchCategory = search.subcategoria ?? search.categoria;

  useEffect(() => {
    setFilters((current) => ({
      ...current,
      categories: searchCategory ? [searchCategory] : [],
    }));
  }, [searchCategory]);

  useEffect(() => {
    setFilters((current) => ({ ...current, search: search.q ?? "" }));
  }, [search.q]);

  const [showFilters, setShowFilters] = useState(false);
  const [showSortOptions, setShowSortOptions] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<number>(16);
  const [pageSizeInput, setPageSizeInput] = useState<string>("16");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [page, pageSize]);

  const selectedCategoryValues = useMemo(
    () => getCategoryFilterValues(categories, filters.categories),
    [categories, filters.categories],
  );

  const results = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    const filtered = products.filter((product) => {
      if (query && !productMatchesSearch(product, query)) return false;
      if (
        filters.categories.length &&
        !matchesProductCategorySelection(product, selectedCategoryValues)
      )
        return false;
      if ((filters.brands ?? []).length && !(filters.brands ?? []).includes(product.brand))
        return false;
      if (
        filters.deliveryTime?.length &&
        !filters.deliveryTime.some((option) => matchesDeliveryOption(product, option))
      )
        return false;
      if (
        filters.shippingMethod?.length &&
        !(brandList.find((brand) => brand.slug === product.brand)?.shipping?.methods ?? []).some(
          (method) => method.enabled && filters.shippingMethod?.includes(method.name),
        )
      )
        return false;
      if (
        filters.paymentMethod?.length &&
        !(brandList.find((brand) => brand.slug === product.brand)?.paymentMethods ?? []).some(
          (method) => method.enabled && filters.paymentMethod?.includes(method.name),
        )
      )
        return false;
      if (
        filters.priceCurrencies?.length &&
        !filters.priceCurrencies.includes(product.priceCurrency ?? "ARS")
      )
        return false;
      if (product.price < filters.minPrice) return false;
      if (product.price > filters.maxPrice) return false;
      if (filters.inStockOnly && product.stock <= 0) return false;
      return true;
    });

    switch (filters.sort) {
      case "precio-asc":
        return filtered.sort((a, b) => a.price - b.price);
      case "precio-desc":
        return filtered.sort((a, b) => b.price - a.price);
      case "nombre-asc":
        return filtered.sort((a, b) => a.name.localeCompare(b.name));
      case "nombre-desc":
        return filtered.sort((a, b) => b.name.localeCompare(a.name));
      case "agregado-asc":
        return filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      case "agregado-desc":
        return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      case "descuento-asc":
        return filtered.sort((a, b) => a.price - b.price);
      case "descuento-desc":
        return filtered.sort((a, b) => b.price - a.price);
      default:
        return filtered.sort((a, b) => a.price - b.price);
    }
  }, [products, filters, selectedCategoryValues]);

  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const hasPreviousPage = page > 0;
  const hasNextPage = page + 1 < totalPages;
  const goToCatalogPage = (nextPage: number) => {
    setPage(nextPage);
    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "smooth" }));
  };
  const paginatedResults = results.slice(page * pageSize, page * pageSize + pageSize);
  const cardImageProductIds = Array.from(
    new Set(paginatedResults.map((product) => product.parentId ?? product.id.split("::")[0]!)),
  );
  const { data: cardImages = {}, isPending: isCardImagesPending } = useQuery(
    catalogQueries.cardImages(cardImageProductIds),
  );
  const paginatedResultsWithImages = paginatedResults.map((product) => {
    const parentId = product.parentId ?? product.id.split("::")[0]!;
    const cardImage = cardImages[parentId];
    return cardImage
      ? {
          ...product,
          image: cardImage.image,
          images: [cardImage.image, ...(cardImage.fallbackImage ? [cardImage.fallbackImage] : [])],
        }
      : product;
  });
  const catalogImageIds = paginatedResultsWithImages
    .filter((product) => Boolean(product.images?.[0]))
    .map((product) => product.id);

  useEffect(() => {
    setFilters((current) => ({ ...current, minPrice: 0, maxPrice: priceLimit }));
  }, [priceLimit]);

  useEffect(() => {
    if (!showSortOptions) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!sortMenuRef.current?.contains(target)) {
        setShowSortOptions(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [showSortOptions]);

  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(totalPages - 1, 0));
    }
  }, [page, totalPages]);

  return (
    <div className="theme-webdesign min-h-screen bg-background text-foreground">
      <div className="aurora-bg" />
      <div className="relative">
        <div className="flex w-full flex-col px-4 pt-16 pb-0 sm:px-6 lg:px-8">
          <BrandHeader
            brand={webDesignConfig}
            displayBrandName="LRG Store Shop"
            logoBrandSlug="store-shop"
          />

          <main className="py-4">
            <header className="max-w-3xl">
              <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
                Catálogo completo
              </p>
              <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">LRG Store Shop</h1>
            </header>

            <div className="mt-6 flex flex-wrap items-center justify-start gap-3">
              <div className="relative w-full basis-full sm:basis-auto sm:max-w-md sm:flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar producto"
                  value={filters.search}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, search: event.target.value }))
                  }
                  className="w-full pl-9"
                />
              </div>

              <Dialog open={showSortOptions} onOpenChange={setShowSortOptions}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm text-foreground shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_8px_18px_rgba(0,0,0,0.16)] transition-colors hover:bg-surface-2/60"
                  >
                    <span className="flex items-center gap-2">
                      <ArrowUpDown className="size-4 text-white" aria-hidden="true" />
                      <span>Ordenar por</span>
                    </span>
                  </button>
                </DialogTrigger>

                <DialogContent className="max-w-md rounded-3xl border border-border/60 bg-background p-5 shadow-2xl">
                  <DialogHeader className="space-y-2">
                    <DialogTitle>Ordenar por</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-1 pt-2">
                    {Object.entries(sortLabels).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setFilters((current) => ({
                            ...current,
                            sort: value as CatalogFilters["sort"],
                          }));
                          setShowSortOptions(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2 ${
                          filters.sort === value
                            ? "bg-surface-2 text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        <span>{label}</span>
                        {filters.sort === value && <span aria-hidden="true">✓</span>}
                      </button>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={showFilters} onOpenChange={setShowFilters}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_8px_18px_rgba(0,0,0,0.16)] transition-colors hover:bg-surface-2/60"
                  >
                    <Funnel className="size-4 text-white" />
                    <span>Filtros</span>
                  </button>
                </DialogTrigger>

                <DialogContent className="max-w-lg rounded-3xl border border-border/60 bg-background p-5 shadow-2xl">
                  <DialogHeader className="space-y-2">
                    <DialogTitle>Filtros</DialogTitle>
                  </DialogHeader>
                  <div className="pt-2">
                    <ProductFilters
                      categories={categories}
                      filters={filters}
                      priceLimit={priceLimit}
                      resultCount={results.length}
                      onChange={(next) => {
                        if ("priceCurrencies" in next)
                          setPriceCurrencies(next.priceCurrencies ?? []);
                        setFilters((current) => ({ ...current, ...next }));
                      }}
                      onReset={() => {
                        setPriceCurrencies(["ARS", "USD"]);
                        setFilters({
                          search: "",
                          categories: [],
                          brands: [],
                          priceCurrencies: ["ARS", "USD"],
                          minPrice: 0,
                          maxPrice: priceLimit,
                          inStockOnly: false,
                          sort: "precio-asc",
                        });
                      }}
                      hideSearch
                      showBrandFilter
                      brandFilterLabel="Tiendas"
                      deliveryOptions={deliveryOptions}
                      shippingOptions={shippingOptions}
                      paymentOptions={paymentOptions}
                    />
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <ActiveFilterChips
              categories={categories}
              filters={filters}
              priceLimit={priceLimit}
              showBrandFilter
              onChange={(next) => {
                if ("priceCurrencies" in next) setPriceCurrencies(next.priceCurrencies ?? []);
                setFilters((current) => ({ ...current, ...next }));
              }}
            />
            <section className="mt-2">
              {results.length === 0 ? (
                <div className="glass-panel mb-8 rounded-2xl p-12 text-center">
                  <h2 className="font-display text-lg font-semibold">Sin resultados</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Probá ajustando los filtros o ampliando el rango de precio.
                  </p>
                </div>
              ) : (
                <ProductImageLoadBoundary
                  imageIds={catalogImageIds}
                  isPreparingImages={isCardImagesPending}
                >
                  <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                    {paginatedResultsWithImages.map((product, index) => (
                      <ProductCard key={product.id} product={product} index={index} />
                    ))}
                  </div>
                </ProductImageLoadBoundary>
              )}
            </section>

            {results.length > 0 && (
              <div className="mt-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => goToCatalogPage(0)}
                    disabled={!hasPreviousPage}
                    className="h-9 px-4"
                  >
                    Principio
                  </Button>
                  <div className="flex items-center gap-1 rounded-full bg-transparent px-3 py-1 text-sm text-foreground">
                    {getVisiblePaginationItems(page, totalPages).map((item, index) => {
                      if (item === "ellipsis-left" || item === "ellipsis-right") {
                        return (
                          <span
                            key={`${item}-${index}`}
                            className="px-2 text-muted-foreground"
                            aria-hidden="true"
                          >
                            …
                          </span>
                        );
                      }

                      const pageIndex = item - 1;
                      return (
                        <button
                          key={`page-${item}`}
                          type="button"
                          className={`h-9 min-w-9 rounded-xl border border-input px-3 py-1.5 text-sm outline-none transition-colors focus-visible:outline-none ${pageIndex === page ? "bg-muted text-foreground" : "bg-transparent text-muted-foreground hover:bg-surface-2"}`}
                          onClick={() => goToCatalogPage(pageIndex)}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => goToCatalogPage(totalPages - 1)}
                    disabled={!hasNextPage}
                    className="h-9 px-4"
                  >
                    Último
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <div className="text-sm text-muted-foreground">Mostrar</div>
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={pageSizeInput}
                    placeholder="Cantidad"
                    onChange={(e) => setPageSizeInput(e.target.value)}
                    className="h-8 w-20 bg-background/50 text-center desktop-no-spinner"
                  />
                  {(() => {
                    const v = Number(pageSizeInput);
                    const isValid = Number.isFinite(v) && v >= 1;
                    const isChanged =
                      pageSizeInput !== "" && String(Math.floor(v)) !== String(pageSize);
                    return (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          if (!isValid || !isChanged) return;
                          const final = Math.min(1000, Math.floor(v));
                          setPageSize(final);
                          setPageSizeInput(String(final));
                          setPage(0);
                        }}
                        disabled={!isValid || !isChanged}
                        className="h-8 px-4"
                      >
                        <Check className="mr-2 h-4 w-4" />
                        Confirmar
                      </Button>
                    );
                  })()}
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  {paginatedResults.length} de {results.length} productos mostrados
                </p>
              </div>
            )}
          </main>
        </div>

        <BrandFooter
          brand={{ ...webDesignConfig, name: "LRG Store Shop" }}
          storeContact={getStoreShopContact()}
        />
      </div>
    </div>
  );
}
