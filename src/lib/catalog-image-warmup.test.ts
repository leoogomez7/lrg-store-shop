import { afterEach, describe, expect, it, vi } from "vitest";
import { isCatalogImageSourceReady, preloadCatalogImageSources } from "./catalog-image-warmup";

describe("preloadCatalogImageSources", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("decodes unique image sources and marks them ready for immediate rendering", async () => {
    let imageCount = 0;
    class MockImage {
      complete = false;
      naturalWidth = 0;
      decoding = "";
      fetchPriority = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        imageCount += 1;
        setTimeout(() => {
          this.complete = true;
          this.naturalWidth = 100;
          this.onload?.();
        }, 0);
      }

      async decode() {}
    }
    vi.stubGlobal("Image", MockImage);

    await preloadCatalogImageSources(["catalog-image-a", "catalog-image-a"]);

    expect(imageCount).toBe(1);
    expect(isCatalogImageSourceReady("catalog-image-a")).toBe(true);
  });
});
