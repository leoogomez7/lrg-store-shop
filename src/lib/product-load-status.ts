const PRODUCT_LOAD_FAILURES_KEY = "lrg-product-load-failures-v1";
const PRODUCT_LOAD_FAILURES_EVENT = "lrg-product-load-failures-updated";

export function normalizeProductLoadPath(pathname: string) {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment).toLowerCase();
      } catch {
        return null;
      }
    });

  if (
    segments.length < 2 ||
    segments.length > 3 ||
    segments.some((segment) => segment === null) ||
    segments[1] === "productos"
  ) {
    return null;
  }

  return `/${segments.join("/")}`;
}

function readProductLoadFailures() {
  if (typeof window === "undefined") return [];
  const stored = window.localStorage.getItem(PRODUCT_LOAD_FAILURES_KEY);
  if (!stored) return [];

  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed.filter((path): path is string => typeof path === "string")
      : [];
  } catch (error) {
    console.warn("No se pudieron leer las marcas de error de productos.", error);
    return [];
  }
}

export function hasProductLoadFailure(pathname: string) {
  const normalizedPath = normalizeProductLoadPath(pathname);
  return normalizedPath !== null && readProductLoadFailures().includes(normalizedPath);
}

export function recordProductLoadFailure(pathname: string) {
  if (typeof window === "undefined") return;
  const normalizedPath = normalizeProductLoadPath(pathname);
  if (!normalizedPath) return;

  const failures = readProductLoadFailures();
  if (!failures.includes(normalizedPath)) {
    window.localStorage.setItem(
      PRODUCT_LOAD_FAILURES_KEY,
      JSON.stringify([...failures, normalizedPath]),
    );
  }
  window.dispatchEvent(new Event(PRODUCT_LOAD_FAILURES_EVENT));
}

export function clearProductLoadFailure(pathname: string) {
  if (typeof window === "undefined") return;
  const normalizedPath = normalizeProductLoadPath(pathname);
  if (!normalizedPath) return;

  const failures = readProductLoadFailures();
  const updatedFailures = failures.filter((path) => path !== normalizedPath);
  if (updatedFailures.length === failures.length) return;

  window.localStorage.setItem(PRODUCT_LOAD_FAILURES_KEY, JSON.stringify(updatedFailures));
  window.dispatchEvent(new Event(PRODUCT_LOAD_FAILURES_EVENT));
}

export function subscribeToProductLoadFailures(onChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  window.addEventListener(PRODUCT_LOAD_FAILURES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PRODUCT_LOAD_FAILURES_EVENT, onChange);
  };
}
