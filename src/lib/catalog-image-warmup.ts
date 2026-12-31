let catalogImageWarmupComplete = false;
const preloadedCatalogImages = new Map<string, Promise<void>>();

export function isCatalogImageWarmupComplete() {
  return catalogImageWarmupComplete;
}

export function completeCatalogImageWarmup() {
  catalogImageWarmupComplete = true;
}

export async function preloadCatalogImageSources(
  sources: string[],
  onProgress: (loaded: number, total: number) => void,
) {
  const uniqueSources = Array.from(new Set(sources.filter(Boolean)));
  let loaded = 0;
  onProgress(0, uniqueSources.length);

  await Promise.all(
    uniqueSources.map((source) => {
      let preload = preloadedCatalogImages.get(source);
      if (!preload) {
        const image = new Image();
        preload = new Promise<void>((resolve) => {
          image.onload = () => resolve();
          image.onerror = () => resolve();
          image.src = source;
          if (image.complete) resolve();
        }).then(async () => {
          try {
            await image.decode();
          } catch {
            // The product image component displays its unavailable-image state on decode failure.
          }
        });
        preloadedCatalogImages.set(source, preload);
      }

      return preload.then(() => {
        loaded += 1;
        onProgress(loaded, uniqueSources.length);
      });
    }),
  );
}
