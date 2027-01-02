const preloadedCatalogImages = new Map<string, Promise<void>>();
const readyCatalogImageSources = new Set<string>();

export function isCatalogImageSourceReady(source?: string) {
  return Boolean(source && readyCatalogImageSources.has(source));
}

export function markCatalogImageSourceReady(source?: string) {
  if (source) readyCatalogImageSources.add(source);
}

export async function preloadCatalogImageSources(sources: string[]) {
  const uniqueSources = Array.from(new Set(sources.filter(Boolean)));
  let nextIndex = 0;

  const loadSource = (source: string) => {
    if (readyCatalogImageSources.has(source)) return Promise.resolve();

    let preload = preloadedCatalogImages.get(source);
    if (!preload) {
      const image = new Image();
      image.decoding = "async";
      image.fetchPriority = "low";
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
      if (source) await loadSource(source);
    }
  };

  await Promise.all(Array.from({ length: Math.min(12, uniqueSources.length) }, worker));
}
