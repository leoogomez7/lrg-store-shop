import { describe, expect, it } from "vitest";
import { getCatalogOrigin } from "./catalog-origin";

describe("getCatalogOrigin", () => {
  it("remembers whether the product was opened from the full or a brand catalog", () => {
    expect(getCatalogOrigin("/", "scents")).toBe("all");
    expect(getCatalogOrigin("/productos", "scents")).toBe("all");
    expect(getCatalogOrigin("/scents/productos", "scents")).toBe("brand");
  });

  it("preserves the catalog origin when navigating between product routes", () => {
    expect(getCatalogOrigin("/scents/perfume", "scents", "all")).toBe("all");
    expect(getCatalogOrigin("/arcade/juego", "arcade", "brand")).toBe("brand");
  });
});
