import { describe, expect, it } from "vitest";
import {
  catalogSearchFromFilters,
  catalogSearchSchema,
  defaultCatalogPageSize,
  defaultCatalogSort,
  getCatalogFiltersFromSearch,
} from "./catalog-route-state";

describe("catalog route state", () => {
  it("keeps default sort, page, and page size out of the URL", () => {
    expect(
      catalogSearchFromFilters(
        {
          search: "",
          categories: [],
          brands: [],
          priceCurrencies: ["ARS", "USD"],
          minPrice: 0,
          maxPrice: 500,
          inStockOnly: false,
          sort: defaultCatalogSort,
        },
        0,
        defaultCatalogPageSize,
        500,
      ),
    ).toMatchObject({
      q: undefined,
      sort: undefined,
      page: undefined,
      size: undefined,
    });
  });

  it("round-trips page, sort, and selected filters through search params", () => {
    const search = catalogSearchFromFilters(
      {
        search: "  teclado  ",
        categories: ["gaming", "accesorios"],
        brands: ["arcade"],
        deliveryTime: ["Entrega inmediata"],
        shippingMethod: ["Correo"],
        paymentMethod: ["Transferencia"],
        priceCurrencies: ["USD"],
        minPrice: 25,
        maxPrice: 450,
        inStockOnly: true,
        sort: "precio-desc",
      },
      4,
      24,
      500,
    );
    const parsedSearch = catalogSearchSchema.parse(search);
    const filters = getCatalogFiltersFromSearch(parsedSearch, 500);

    expect(parsedSearch.page).toBe(5);
    expect(parsedSearch.size).toBe(24);
    expect(filters).toMatchObject({
      search: "teclado",
      categories: ["gaming", "accesorios"],
      brands: ["arcade"],
      deliveryTime: ["Entrega inmediata"],
      shippingMethod: ["Correo"],
      paymentMethod: ["Transferencia"],
      priceCurrencies: ["USD"],
      minPrice: 25,
      maxPrice: 450,
      inStockOnly: true,
      sort: "precio-desc",
    });
  });

  it("reads existing category links while supporting filter URLs", () => {
    expect(
      getCatalogFiltersFromSearch(
        catalogSearchSchema.parse({ categoria: "gaming", subcategoria: "consolas" }),
        500,
      ).categories,
    ).toEqual(["consolas"]);
  });

  it("parses shareable page and page-size values from URL strings", () => {
    expect(catalogSearchSchema.parse({ page: "5", size: "24" })).toMatchObject({
      page: 5,
      size: 24,
    });
  });
});
