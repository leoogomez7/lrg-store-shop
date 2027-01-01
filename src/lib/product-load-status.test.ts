import { describe, expect, it } from "vitest";
import { normalizeProductLoadPath } from "./product-load-status";

describe("product load failure paths", () => {
  it("normalizes product and variant detail paths", () => {
    expect(normalizeProductLoadPath("/scents/Lattafa-Kingdom")).toBe("/scents/lattafa-kingdom");
    expect(normalizeProductLoadPath("/arcade/joystick/negro")).toBe("/arcade/joystick/negro");
  });

  it("ignores routes that are not product detail pages", () => {
    expect(normalizeProductLoadPath("/scents")).toBeNull();
    expect(normalizeProductLoadPath("/scents/productos")).toBeNull();
    expect(normalizeProductLoadPath("/productos")).toBeNull();
  });
});
