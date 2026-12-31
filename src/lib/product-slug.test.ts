import { describe, expect, it } from "vitest";
import { buildPublicProductPath, getPublicProductNameSlug } from "./product-slug";

describe("public product paths", () => {
  it("uses only the normalized product name for its URL segment", () => {
    expect(getPublicProductNameSlug("EA Sports FC 27")).toBe("ea-sports-fc-27");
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

  it("omits a variant segment when the product has no variant", () => {
    expect(buildPublicProductPath({ brand: "scents", name: "Oud Royal" })).toBe(
      "/scents/oud-royal",
    );
  });
});
