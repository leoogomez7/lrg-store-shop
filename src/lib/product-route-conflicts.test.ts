import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { findProductRouteConflict } from "./product-route-conflicts";

const product = (overrides: Partial<Product> = {}): Product => ({
  id: "product-1",
  slug: "product-1",
  brand: "arcade",
  name: "EA SPORT FC 27 - PS5",
  category: "Gaming",
  price: 100,
  stock: 1,
  rating: 0,
  reviews: 0,
  short: "",
  description: "",
  features: [],
  createdAt: "2026-01-01",
  variants: [{ id: "primary", name: "Primario", price: 100, description: "", stock: 1 }],
  ...overrides,
});

describe("public product route conflicts", () => {
  it("finds same product and variant routes despite casing and punctuation differences", () => {
    const existing = product({ name: "EA Sport FC 27 PS5" });
    const candidate = product({
      id: "product-2",
      name: "ea sport fc 27 - ps5",
      variants: [{ id: "primary-2", name: "PRIMARIO", price: 100, description: "", stock: 1 }],
    });

    expect(findProductRouteConflict(candidate, [existing])).toEqual({
      productName: existing.name,
      variantName: "Primario",
    });
  });

  it("allows the same product name when the variant route differs", () => {
    const existing = product();
    const candidate = product({
      id: "product-2",
      variants: [{ id: "secondary", name: "Secundario", price: 100, description: "", stock: 1 }],
    });

    expect(findProductRouteConflict(candidate, [existing])).toBeNull();
  });

  it("does not treat the product being edited as a route conflict", () => {
    const existing = product();

    expect(findProductRouteConflict(existing, [existing], existing.id)).toBeNull();
  });
});
