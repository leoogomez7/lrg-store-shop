import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import type { BrandSlug } from "@/config/brands";
import { getCatalogOrigin } from "@/lib/catalog-origin";
import { getPublicProductNameSlug, normalizeProductSlugSegment } from "@/lib/product-slug";

declare module "@tanstack/history" {
  interface HistoryState {
    catalogOrigin?: import("@/lib/catalog-origin").CatalogOrigin;
  }
}

export function ProductPageLink({
  brand,
  name,
  productSlug: productSlugProp,
  variantName,
  className,
  children,
  ariaLabel,
}: {
  brand: BrandSlug;
  name: string;
  productSlug?: string;
  variantName?: string;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const location = useRouterState({ select: (state) => state.location });
  const catalogOrigin = getCatalogOrigin(location.pathname, brand, location.state.catalogOrigin);
  const productSlug = productSlugProp || getPublicProductNameSlug(name);
  const variantSlug = normalizeProductSlugSegment(variantName);

  if (variantSlug) {
    return (
      <Link
        to="/$brand/$productSlug/$variantSlug"
        params={{ brand, productSlug, variantSlug }}
        state={catalogOrigin ? (previous) => ({ ...previous, catalogOrigin }) : undefined}
        className={className}
        aria-label={ariaLabel}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link
      to="/$brand/$productSlug"
      params={{ brand, productSlug }}
      state={catalogOrigin ? (previous) => ({ ...previous, catalogOrigin }) : undefined}
      className={className}
      aria-label={ariaLabel}
    >
      {children}
    </Link>
  );
}
