let catalogImageWarmupComplete = false;
const preloadedCatalogImages = new Map<string, Promise<void>>();
const readyCatalogImageSources = new Set<string>();

export function isCatalogImageWarmupComplete() {
  return catalogImageWarmupComplete;
}

export function completeCatalogImageWarmup() {
  catalogImageWarmupComplete = true;
}

export function isCatalogImageSourceReady(source?: string) {
  return Boolean(source && readyCatalogImageSources.has(source));
}

export async function preloadCatalogImageSources(
  sources: string[],
  onProgress: (loaded: number, total: number) => void,
) {
  const uniqueSources = Array.from(new Set(sources.filter(Boolean)));
  let nextIndex = 0;
  let loadedCount = 0;
  onProgress(0, uniqueSources.length);

  const loadSource = (source: string) => {
    let preload = preloadedCatalogImages.get(source);
    if (!preload) {
      const image = new Image();
      preload = new Promise<void>((resolve) => {
        image.onload = () => resolve();
        image.onerror = () => resolve();
        image.src = source;
        if (image.complete) resolve();
      }).then(async () => {
        if (!image.naturalWidth) {
          preloadedCatalogImages.delete(source);
          return;
        }

        try {
          await image.decode();
        } catch {
          if (!image.naturalWidth) {
            preloadedCatalogImages.delete(source);
            return;
          }
        }
        readyCatalogImageSources.add(source);
      });
      preloadedCatalogImages.set(source, preload);
    }

    return preload;
  };

  const worker = async () => {
    while (nextIndex < uniqueSources.length) {
      const source = uniqueSources[nextIndex];
      nextIndex += 1;
      if (!source) continue;

      await loadSource(source);
      loadedCount += 1;
      onProgress(loadedCount, uniqueSources.length);
    }
  };

  await Promise.all(Array.from({ length: Math.min(12, uniqueSources.length) }, worker));
}
