let catalogImageWarmupComplete = false;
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

export function markCatalogImageSourceReady(source?: string) {
  if (source) readyCatalogImageSources.add(source);
}
