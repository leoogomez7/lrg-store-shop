import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Check, Funnel, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ActiveFilterChips,
  ProductFilters,
  type CatalogFilters,
} from "@/components/product/product-filters";
import {
  buildDeliveryOptions,
  formatDeliveryTime,
  getCategoryFilterValues,
  matchesProductCategorySelection,
  matchesDeliveryOption,
  sortLabels,
} from "@/components/product/product-filter-utils";
import { ProductCard } from "@/components/product/product-card";
import { ProductImageLoadBoundary } from "@/components/common/product-visual";
import { CatalogRouteLoading } from "@/components/common/catalog-route-loading";
import { applyAdminSettings, getBrand, refreshBrandData } from "@/config/brands";
import { catalogQueries } from "@/services/catalog.service";
import { orders } from "@/data/orders";
import { productMatchesSearch } from "@/data/products";
import { getVisiblePaginationItems } from "@/lib/pagination";
import { canonicalUrl } from "@/lib/seo";
import { isCatalogImageSourceReady, preloadCatalogImageSources } from "@/lib/catalog-image-warmup";
import {
  catalogSearchFromFilters,
  catalogSearchSchema,
  defaultCatalogPageSize,
  defaultCatalogSort,
  getCatalogFiltersFromSearch,
  getCatalogPriceCurrencies,
} from "@/lib/catalog-route-state";

export const Route = createFileRoute("/$brand/productos")({
  pendingComponent: CatalogRouteLoading,
  pendingMs: 0,
  pendingMinMs: 0,
  validateSearch: catalogSearchSchema,
  loader: async ({ params, context }) => {
    const brand = getBrand(params.brand);
    if (!brand) throw notFound();
    const [settings] = await Promise.all([
      context.queryClient.ensureQueryData(catalogQueries.settings()),
      context.queryClient.ensureQueryData(catalogQueries.catalogSummariesByBrand(brand.slug)),
    ]);
    applyAdminSettings(settings);
    refreshBrandData();
    return { brandSlug: brand.slug, settings };
  },
  head: ({ params }) => {
    const brand = getBrand(params.brand);
    const title = brand ? `${brand.name} | LRG Store Shop` : "LRG Store Shop";
    const description = brand
      ? `Explorá el catálogo completo de ${brand.name}: ${brand.keywords.join(", ")}.`
      : "Catálogo del ecosistema LRG Store Shop.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "robots", content: "index,follow" },
      ],
      links: [
        { rel: "canonical", href: canonicalUrl(`/${brand?.slug ?? params.brand}/productos`) },
        {
          rel: "icon",
          href: brand?.favicon ?? "/favicon.png",
          type: "image/png",
        },
      ],
    };
  },
  component: CatalogPage,
});

function CatalogPage() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const { settings } = Route.useLoaderData();
  const brand = getBrand(params.brand)!;
  const navigate = useNavigate({ from: "/$brand/productos" });
  const queryClient = useQueryClient();
  const { data: products } = useSuspenseQuery(catalogQueries.catalogSummariesByBrand(brand.slug));
  const [, setBrandDataVersion] = useState(0);

  useEffect(() => {
    applyAdminSettings(settings);
    refreshBrandData();
    const handleBrandDataUpdated = () => setBrandDataVersion((current) => current + 1);
    window.addEventListener("lrg-brand-data-updated", handleBrandDataUpdated);
    return () => window.removeEventListener("lrg-brand-data-updated", handleBrandDataUpdated);
  }, [settings]);

  const configuredCategories = brand.categories;
  const priceCurrencies = useMemo(
    () => getCatalogPriceCurrencies({ currencies: search.currencies }),
    [search.currencies],
  );
  const deliveryOptions = buildDeliveryOptions(products);
  const shippingOptions = (brand.shipping?.methods ?? [])
    .filter((method) => method.enabled)
    .map((method) => method.name);
  const paymentOptions = (brand.paymentMethods ?? [])
    .filter((method) => method.enabled)
    .map((method) => method.name);

  const priceLimit = useMemo(
    () =>
      Math.max(
        50,
        Math.max(
          0,
          ...products
            .filter(
              (product) =>
                !priceCurrencies.length || priceCurrencies.includes(product.priceCurrency ?? "ARS"),
            )
            .map((product) => product.price),
        ),
      ),
    [products, priceCurrencies],
  );

  const filters = useMemo(
    () => getCatalogFiltersFromSearch(search, priceLimit, false),
    [priceLimit, search],
  );

  const [showFilters, setShowFilters] = useState(false);
  const [showSortOptions, setShowSortOptions] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const page = Math.max(0, (search.page ?? 1) - 1);
  const pageSize = search.size ?? defaultCatalogPageSize;
  const [pageSizeInput, setPageSizeInput] = useState(() => String(pageSize));

  useEffect(() => {
    setPageSizeInput(String(pageSize));
  }, [pageSize]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [page, pageSize]);

  const updateFilters = (next: Partial<CatalogFilters>, replace = false) => {
    const nextFilters = { ...filters, ...next };
    void navigate({
      search: (previous) => ({
        ...previous,
        ...catalogSearchFromFilters(nextFilters, 0, pageSize, priceLimit),
      }),
      replace,
    });
  };

  const selectedCategoryValues = useMemo(
    () => getCategoryFilterValues(configuredCategories, filters.categories),
    [configuredCategories, filters.categories],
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
      if (
        filters.deliveryTime?.length &&
        !filters.deliveryTime.some((option) => matchesDeliveryOption(product, option))
      )
        return false;
      if (
        filters.shippingMethod?.length &&
        !filters.shippingMethod.some((option) => shippingOptions.includes(option))
      )
        return false;
      if (
        filters.paymentMethod?.length &&
        !filters.paymentMethod.some((option) => paymentOptions.includes(option))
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
  }, [products, filters, selectedCategoryValues, shippingOptions, paymentOptions]);

  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const hasPreviousPage = page > 0;
  const hasNextPage = page + 1 < totalPages;
  const goToCatalogPage = (nextPage: number) => {
    void navigate({
      search: (previous) => ({
        ...previous,
        ...catalogSearchFromFilters(filters, nextPage, pageSize, priceLimit),
      }),
    });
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
    .map((product) => product.images![0]!);
  const prefetchCatalogPage = useCallback(
    async (targetPage: number) => {
      const targetProducts = results.slice(targetPage * pageSize, targetPage * pageSize + pageSize);
      const targetProductIds = Array.from(
        new Set(targetProducts.map((product) => product.parentId ?? product.id.split("::")[0]!)),
      );
      if (targetProductIds.length === 0) return;

      try {
        const images = await queryClient.fetchQuery(catalogQueries.cardImages(targetProductIds));
        const imageEntries = Object.values(images);
        await preloadCatalogImageSources(imageEntries.map(({ image }) => image));
        await preloadCatalogImageSources(
          imageEntries.flatMap(({ image, fallbackImage }) =>
            !isCatalogImageSourceReady(image) && fallbackImage ? [fallbackImage] : [],
          ),
        );
      } catch (error) {
        console.warn("No se pudieron precargar las imágenes de la página siguiente.", error);
      }
    },
    [pageSize, queryClient, results],
  );

  useEffect(() => {
    if (page + 1 < totalPages) void prefetchCatalogPage(page + 1);
    if (page > 0) void prefetchCatalogPage(page - 1);
  }, [page, prefetchCatalogPage, totalPages]);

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
      void navigate({
        replace: true,
        search: (previous) => ({
          ...previous,
          ...catalogSearchFromFilters(filters, Math.max(totalPages - 1, 0), pageSize, priceLimit),
        }),
      });
    }
  }, [filters, navigate, page, pageSize, priceLimit, totalPages]);

  return (
    <main className="w-full px-4 pb-4 pt-20 sm:px-6 lg:px-8">
      <header className="max-w-2xl">
        <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Catálogo</p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{brand.name}</h1>
        <p className="mt-3 text-muted-foreground">{brand.description}</p>
      </header>

      <div className="mt-6 flex flex-wrap items-center justify-start gap-3">
        <div className="relative w-full basis-full sm:basis-auto sm:max-w-md sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar producto"
            value={filters.search}
            onChange={(event) => updateFilters({ search: event.target.value }, true)}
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
                    updateFilters({ sort: value as CatalogFilters["sort"] });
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
                categories={configuredCategories}
                filters={filters}
                priceLimit={priceLimit}
                resultCount={results.length}
                deliveryOptions={deliveryOptions}
                shippingOptions={shippingOptions}
                paymentOptions={paymentOptions}
                onChange={(next) => {
                  updateFilters(next);
                }}
                onReset={() => {
                  updateFilters({
                    search: "",
                    categories: [],
                    priceCurrencies: ["ARS", "USD"],
                    minPrice: 0,
                    maxPrice: priceLimit,
                    inStockOnly: false,
                    sort: defaultCatalogSort,
                  });
                }}
                hideSearch
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <ActiveFilterChips
        categories={configuredCategories}
        filters={filters}
        priceLimit={priceLimit}
        onChange={(next) => updateFilters(next)}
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
            key={JSON.stringify(search)}
            imageIds={catalogImageIds}
            isPreparingImages={isCardImagesPending}
            waitForImages
            brandSlug={brand.slug}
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
              onPointerEnter={() => void prefetchCatalogPage(0)}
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
                    onPointerEnter={() => void prefetchCatalogPage(pageIndex)}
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
              onPointerEnter={() => void prefetchCatalogPage(totalPages - 1)}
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
              id="brand-catalog-page-size"
              name="pageSize"
              aria-label="Cantidad de productos por página"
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
              const isChanged = pageSizeInput !== "" && String(Math.floor(v)) !== String(pageSize);
              return (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!isValid || !isChanged) return;
                    const final = Math.min(1000, Math.floor(v));
                    void navigate({
                      search: (previous) => ({
                        ...previous,
                        ...catalogSearchFromFilters(filters, 0, final, priceLimit),
                      }),
                    });
                    setPageSizeInput(String(final));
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
  );
}
