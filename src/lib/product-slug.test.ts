import { describe, expect, it } from "vitest";
import {
  buildProductPublicSlug,
  buildPublicProductPath,
  getProductIdentityFromPublicSlug,
  getPublicProductNameSlug,
} from "./product-slug";

describe("public product paths", () => {
  it("uses only the normalized product name for its URL segment", () => {
    expect(getPublicProductNameSlug("EA Sports FC 27")).toBe("ea-sports-fc-27");
  });

  it("does not mistake a product name ending in digits for an encoded identity", () => {
    expect(getProductIdentityFromPublicSlug("ea-sport-fc-27")).toBeNull();
    expect(getProductIdentityFromPublicSlug("nintendo-switch-2")).toBeNull();
  });

  it("still recognizes generated internal product identities", () => {
    const slug = buildProductPublicSlug({
      name: "EA Sports FC 27",
      id: "product-1790358417278",
    });

    expect(getProductIdentityFromPublicSlug(slug)).toBe("product-1790358417278");
  });

  it("recognizes identities whose encoded numeric token exceeds 200 digits", () => {
    const identity = `product-${"x".repeat(100)}`;
    const slug = buildProductPublicSlug({ name: "EA SPORT FC 27 - PS5", id: identity });

    expect(slug.match(/-(\d+)$/)?.[1]?.length ?? 0).toBeGreaterThan(200);
    expect(getProductIdentityFromPublicSlug(slug)).toBe(identity);
  });

  it("uses readable product and variant names without generated IDs", () => {
    expect(
      buildPublicProductPath({
        brand: "arcade",
        name: "Joystick Inalámbrico",
        variantName: "Negro / Bluetooth",
      }),
    ).toBe("/arcade/joystick-inalambrico/negro-bluetooth");
  });

  it("uses the unique catalog slug when one is provided", () => {
    const slug = buildProductPublicSlug({
      name: "EA SPORT FC 27 - PS5",
      variantName: "Primario",
      id: "product-123::variant-456",
    });

    expect(
      buildPublicProductPath({
        brand: "arcade",
        name: "EA SPORT FC 27 - PS5",
        productSlug: slug,
        variantName: "Primario",
      }),
    ).toBe(`/arcade/${slug}/primario`);
  });

  it("omits a variant segment when the product has no variant", () => {
    expect(buildPublicProductPath({ brand: "scents", name: "Oud Royal" })).toBe(
      "/scents/oud-royal",
    );
  });
});
