import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { BrandSlug } from "@/config/brands";
import { normalizeProductSlugSegment } from "@/lib/product-slug";

export function ProductPageLink({
  brand,
  name,
  variantName,
  className,
  children,
  ariaLabel,
}: {
  brand: BrandSlug;
  name: string;
  variantName?: string;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const productSlug = normalizeProductSlugSegment(name) || "producto";
  const variantSlug = normalizeProductSlugSegment(variantName);

  if (variantSlug) {
    return (
      <Link
        to="/$brand/$productSlug/$variantSlug"
        params={{ brand, productSlug, variantSlug }}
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
      className={className}
      aria-label={ariaLabel}
    >
      {children}
    </Link>
  );
}
