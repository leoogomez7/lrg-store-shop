import { z } from "zod";
import type { CatalogFilters, SortOption } from "@/components/product/product-filters";
import type { CurrencyCode } from "@/data/products";

export const defaultCatalogSort: SortOption = "agregado-asc";
export const defaultCatalogPageSize = 16;
const defaultCurrencies: CurrencyCode[] = ["ARS", "USD"];

export const catalogSearchSchema = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
  subcategoria: z.string().optional(),
  cats: z.string().optional(),
  brands: z.string().optional(),
  delivery: z.string().optional(),
  shipping: z.string().optional(),
  payment: z.string().optional(),
  currencies: z.string().optional(),
  min: z.coerce.number().finite().min(0).optional(),
  max: z.coerce.number().finite().min(0).optional(),
  stock: z.literal("1").optional(),
  sort: z
    .enum([
      "precio-asc",
      "precio-desc",
      "nombre-asc",
      "nombre-desc",
      "agregado-asc",
      "agregado-desc",
      "descuento-asc",
      "descuento-desc",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  size: z.coerce.number().int().min(1).max(1000).optional(),
});

export type CatalogSearch = z.infer<typeof catalogSearchSchema>;

function readList(value?: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    return value.split(",").filter(Boolean);
  }
  return [];
}

function writeList(values: string[] | undefined): string | undefined {
  return values?.length ? JSON.stringify(Array.from(new Set(values))) : undefined;
}

export function getCatalogPriceCurrencies(search: CatalogSearch): CurrencyCode[] {
  if (!search.currencies) return [...defaultCurrencies];
  return readList(search.currencies).filter(
    (currency): currency is CurrencyCode => currency === "ARS" || currency === "USD",
  );
}

export function getCatalogFiltersFromSearch(
  search: CatalogSearch,
  priceLimit: number,
  includeBrands = true,
): CatalogFilters {
  const categories =
    search.cats !== undefined
      ? readList(search.cats)
      : [search.subcategoria ?? search.categoria].filter((value): value is string =>
          Boolean(value),
        );

  return {
    search: search.q ?? "",
    categories,
    ...(includeBrands ? { brands: readList(search.brands) } : {}),
    deliveryTime: readList(search.delivery),
    shippingMethod: readList(search.shipping),
    paymentMethod: readList(search.payment),
    priceCurrencies: getCatalogPriceCurrencies(search),
    minPrice: search.min ?? 0,
    maxPrice: search.max ?? priceLimit,
    inStockOnly: search.stock === "1",
    sort: search.sort ?? defaultCatalogSort,
  };
}

export function catalogSearchFromFilters(
  filters: CatalogFilters,
  page: number,
  pageSize: number,
  priceLimit: number,
): CatalogSearch {
  const currencies = filters.priceCurrencies ?? [];
  const hasDefaultCurrencies =
    currencies.length === 0 ||
    (currencies.includes("ARS") && currencies.includes("USD") && currencies.length === 2);

  return {
    q: filters.search.trim() || undefined,
    categoria: undefined,
    subcategoria: undefined,
    cats: writeList(filters.categories),
    brands: writeList(filters.brands),
    delivery: writeList(filters.deliveryTime),
    shipping: writeList(filters.shippingMethod),
    payment: writeList(filters.paymentMethod),
    currencies: hasDefaultCurrencies ? undefined : writeList(currencies),
    min: filters.minPrice > 0 ? filters.minPrice : undefined,
    max: filters.maxPrice < priceLimit ? filters.maxPrice : undefined,
    stock: filters.inStockOnly ? "1" : undefined,
    sort: filters.sort === defaultCatalogSort ? undefined : filters.sort,
    page: page > 0 ? page + 1 : undefined,
    size: pageSize === defaultCatalogPageSize ? undefined : pageSize,
  };
}
