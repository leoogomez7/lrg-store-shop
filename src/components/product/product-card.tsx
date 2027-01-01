import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart, ShoppingCart, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useKindeAuth } from "@kinde-oss/kinde-auth-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductVisual } from "@/components/common/product-visual";
import { ProductPageLink } from "@/components/product/product-page-link";
import { getCatalogOrigin } from "@/lib/catalog-origin";
import { formatPrice } from "@/lib/format";
import {
  buildPublicProductPath,
  getPublicProductNameSlug,
  normalizeProductSlugSegment,
} from "@/lib/product-slug";
import {
  clearProductLoadFailure,
  hasProductLoadFailure,
  recordProductLoadFailure,
  subscribeToProductLoadFailures,
} from "@/lib/product-load-status";
import { catalogQueries } from "@/services/catalog.service";
import { useCart } from "@/store/cart-context";
import type { Product } from "@/data/products";
import {
  hydrateFavorites,
  subscribeToFavoriteChanges,
  toggleFavoriteProduct,
} from "@/lib/favorites";

export function ProductCard({
  product,
  index = 0,
  onFavoriteChange,
}: {
  product: Product;
  index?: number;
  onFavoriteChange?: (isFavorite: boolean) => void;
}) {
  const { addProduct } = useCart();
  const { user } = useKindeAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const location = useRouterState({ select: (state) => state.location });
  const catalogOrigin = getCatalogOrigin(
    location.pathname,
    product.brand,
    location.state.catalogOrigin,
  );
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteOwner, setFavoriteOwner] = useState<string | null>(null);
  const productPath = buildPublicProductPath({
    brand: product.brand,
    name: product.name,
    productSlug: product.slug,
    variantName: product.variantName,
  });
  const productSlug = product.slug || getPublicProductNameSlug(product.name);
  const variantSlug = normalizeProductSlugSegment(product.variantName);
  const detailAvailability = useQuery({
    ...catalogQueries.detailByProductSlug(product.brand, productSlug, variantSlug || undefined),
    retry: false,
  });
  const [hasLoadFailure, setHasLoadFailure] = useState(false);
  const outOfStock = !product.stockUnlimited && product.stock <= 0;
  const discountPercent = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0;
  const discountLabel = discountPercent > 0 ? `${discountPercent}% OFF` : undefined;
  const deliveryLabel = (() => {
    if (!product.badge) return undefined;
    if (/entrega digital/i.test(product.badge)) return "Entrega inmediata";
    const match = product.badge.match(/entrega\s*(\d+)\s*d[ií]as?/i);
    if (match) return `Entrega ${match[1]} días`;
    return undefined;
  })();
  const preloadProductRoute = () => {
    if (variantSlug) {
      void router.preloadRoute({
        to: "/$brand/$productSlug/$variantSlug",
        params: { brand: product.brand, productSlug, variantSlug },
      });
    } else {
      void router.preloadRoute({
        to: "/$brand/$productSlug",
        params: { brand: product.brand, productSlug },
      });
    }
  };
  const navigateToProduct = () => {
    if (variantSlug) {
      void navigate({
        to: "/$brand/$productSlug/$variantSlug",
        params: { brand: product.brand, productSlug, variantSlug },
        state: (previous) => (catalogOrigin ? { ...previous, catalogOrigin } : previous),
      });
    } else {
      void navigate({
        to: "/$brand/$productSlug",
        params: { brand: product.brand, productSlug },
        state: (previous) => (catalogOrigin ? { ...previous, catalogOrigin } : previous),
      });
    }
  };

  useEffect(() => {
    const owner = user?.id ?? null;
    setFavoriteOwner(owner);
    if (!owner) return;
    const unsubscribe = subscribeToFavoriteChanges(owner, (ids) => {
      setIsFavorite(ids.includes(product.id));
    });
    void hydrateFavorites(owner).then((ids) => setIsFavorite(ids.includes(product.id)));
    return unsubscribe;
  }, [product.id, user?.id]);

  useEffect(() => {
    const updateStatus = () => setHasLoadFailure(hasProductLoadFailure(productPath));
    updateStatus();
    return subscribeToProductLoadFailures(updateStatus);
  }, [productPath]);

  useEffect(() => {
    if (detailAvailability.isPending) return;
    if (detailAvailability.isError || !detailAvailability.data) {
      recordProductLoadFailure(productPath);
      return;
    }
    clearProductLoadFailure(productPath);
  }, [
    detailAvailability.data,
    detailAvailability.isError,
    detailAvailability.isPending,
    productPath,
  ]);

  return (
    <article
      className="glass-panel group flex flex-col overflow-hidden rounded-2xl"
      role="link"
      tabIndex={0}
      aria-label={`Ver descripción de ${product.name}`}
      onPointerEnter={preloadProductRoute}
      onFocus={preloadProductRoute}
      onClick={(event) => {
        if (event.defaultPrevented) return;
        if (event.target instanceof Element && event.target.closest("a, button")) return;
        navigateToProduct();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigateToProduct();
        }
      }}
      style={{
        transition:
          "transform 500ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)",
        opacity: 1,
        transform: "translateY(0)",
      }}
    >
      <div className="relative">
        <ProductPageLink
          brand={product.brand}
          name={product.name}
          productSlug={productSlug}
          variantName={product.variantName}
          className="relative block cursor-pointer"
        >
          <ProductVisual
            seed={product.id}
            label={product.name}
            image={product.images?.[0]}
            fallbackImage={product.images?.[1]}
            priority={index < 4}
            className="aspect-3/2"
          />
          <div className="absolute left-3 top-3 flex flex-col gap-2">
            {discountLabel && (
              <Badge className="glass border-0 text-foreground backdrop-blur">
                {discountLabel}
              </Badge>
            )}
            {deliveryLabel && (
              <Badge className="glass border-0 text-foreground backdrop-blur">
                {deliveryLabel}
              </Badge>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={
              isFavorite
                ? `Quitar ${product.name} de favoritos`
                : `Agregar ${product.name} a favoritos`
            }
            title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
            className="absolute right-3 top-3 z-10 rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur hover:bg-background"
            onClick={(event) => {
              event.stopPropagation();
              if (!favoriteOwner) return;
              const nextIsFavorite = toggleFavoriteProduct(favoriteOwner, product.id).includes(
                product.id,
              );
              setIsFavorite(nextIsFavorite);
              onFavoriteChange?.(nextIsFavorite);
            }}
          >
            <Heart className={isFavorite ? "fill-current text-rose-500" : ""} />
          </Button>
        </ProductPageLink>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div>
          <div>
            <h3 className="flex items-center gap-1 font-display leading-snug font-semibold">
              <ProductPageLink
                brand={product.brand}
                name={product.name}
                productSlug={productSlug}
                variantName={product.variantName}
                className="cursor-pointer transition-colors hover:text-primary"
              >
                {product.name}
              </ProductPageLink>
              {hasLoadFailure && (
                <TriangleAlert
                  className="size-4 shrink-0 text-amber-400"
                  role="img"
                  aria-label={`La ficha de ${product.name} mostró un error de carga`}
                  title="La ficha mostró un error de carga"
                />
              )}
            </h3>
            {product.variantName && (
              <span className="mt-1 inline-flex rounded-full border border-border/80 bg-background/60 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                {product.variantName}
              </span>
            )}
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            <p className="font-display text-xl font-semibold">{formatPrice(product.price)}</p>
            {product.compareAtPrice && (
              <p className="text-xs text-muted-foreground line-through">
                {formatPrice(product.compareAtPrice)}
              </p>
            )}
          </div>
          <Button
            size="sm"
            variant={outOfStock ? "outline" : "default"}
            className="size-8 px-0 sm:h-9 sm:w-auto sm:px-3"
            disabled={outOfStock}
            aria-label={
              outOfStock ? `${product.name} sin stock` : `Agregar ${product.name} al carrito`
            }
            title={outOfStock ? "Sin stock" : "Agregar al carrito"}
            onClick={(event) => {
              event.stopPropagation();
              addProduct(product);
            }}
          >
            {!outOfStock && <ShoppingCart className="size-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{outOfStock ? "Sin stock" : "Agregar"}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="glass-panel overflow-hidden rounded-2xl">
      <div className="aspect-4/3 animate-pulse bg-surface-2" />
      <div className="space-y-3 p-5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
        <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-surface-2" />
        <div className="h-8 w-1/2 animate-pulse rounded bg-surface-2" />
      </div>
    </div>
  );
}
