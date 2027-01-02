import storeShopLogo from "@/assets/logo.png";
import arcadeLogo from "@/assets/logo-arcade.png";
import scentsLogo from "@/assets/logo-scents.png";
import webDeveloperLogo from "@/assets/logo-web-developer.png";
import type { BrandSlug } from "@/config/brands/types";
import { cn } from "@/lib/utils";
import { cropImageDataUrl } from "@/lib/image-processing";
import {
  completeCatalogImageWarmup,
  isCatalogImageSourceReady,
  isCatalogImageWarmupComplete,
  markCatalogImageSourceReady,
} from "@/lib/catalog-image-warmup";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const croppedImageCache = new Map<string, string | null>();
const ProductImageLoadContext = createContext<{
  markReady: (id: string) => void;
  loadEagerly: boolean;
} | null>(null);

function getCatalogLogo(brandSlug?: BrandSlug) {
  return brandSlug === "arcade"
    ? arcadeLogo
    : brandSlug === "scents"
      ? scentsLogo
      : brandSlug === "web-developer"
        ? webDeveloperLogo
        : storeShopLogo;
}

export function CroppedProductImage({
  image,
  label,
  className,
}: {
  image: string;
  label: string;
  className?: string;
}) {
  const [processedImage, setProcessedImage] = useState<{ source: string; value: string } | null>(
    () => {
      if (!croppedImageCache.has(image)) return null;
      return { source: image, value: croppedImageCache.get(image) ?? image };
    },
  );
  const displayedImage = processedImage?.source === image ? processedImage.value : image;

  useEffect(() => {
    if (croppedImageCache.has(image)) {
      setProcessedImage({ source: image, value: croppedImageCache.get(image) ?? image });
      return;
    }

    let cancelled = false;
    void cropImageDataUrl(image)
      .then((result) => {
        const croppedResult = result === image ? null : result;
        croppedImageCache.set(image, croppedResult);
        if (!cancelled) setProcessedImage({ source: image, value: result });
      })
      .catch((error: unknown) => {
        croppedImageCache.set(image, null);
        if (!cancelled) setProcessedImage({ source: image, value: image });
        console.warn("No se pudo ajustar el encuadre; se mantiene la imagen original.", error);
      });
    return () => {
      cancelled = true;
    };
  }, [image]);

  return (
    <img
      src={displayedImage}
      alt={label}
      className={cn("size-full object-contain", className)}
      decoding="async"
    />
  );
}

export function ProgressiveProductImage({
  thumbnail,
  image,
  label,
  className,
  loadKey,
}: {
  thumbnail?: string;
  image?: string;
  label: string;
  className?: string;
  loadKey?: string;
}) {
  const preview = thumbnail || image;
  const loadContext = useContext(ProductImageLoadContext);
  const markReady = loadContext?.markReady;
  const [previewLoaded, setPreviewLoaded] = useState(() => isCatalogImageSourceReady(preview));
  const [previewFailed, setPreviewFailed] = useState(false);
  const [fullImageLoaded, setFullImageLoaded] = useState(() => isCatalogImageSourceReady(image));
  const [fullImageFailed, setFullImageFailed] = useState(false);
  const previewRef = useRef<HTMLImageElement>(null);
  const fullImageRef = useRef<HTMLImageElement>(null);

  const fullImageUnavailable = !image || image === preview || fullImageFailed;
  const allImagesFailed = previewFailed && fullImageUnavailable;

  useEffect(() => {
    const previewElement = previewRef.current;
    if (previewElement?.complete && previewElement.naturalWidth > 0) {
      setPreviewLoaded(true);
      markCatalogImageSourceReady(preview);
      if (fullImageUnavailable) markReady?.(loadKey ?? "");
    }

    const fullImageElement = fullImageRef.current;
    if (fullImageElement?.complete && fullImageElement.naturalWidth > 0) {
      setFullImageLoaded(true);
      markCatalogImageSourceReady(image);
      markReady?.(loadKey ?? "");
    }
  }, [fullImageUnavailable, image, loadKey, markReady, preview]);

  if (!preview) return null;

  return (
    <div className={cn("relative size-full overflow-hidden", className)}>
      {!previewLoaded && !fullImageLoaded && !allImagesFailed && <ProductImageLoader />}
      <img
        ref={previewRef}
        src={preview}
        alt={label}
        decoding="async"
        onLoad={() => {
          setPreviewLoaded(true);
          markCatalogImageSourceReady(preview);
          if (fullImageUnavailable) markReady?.(loadKey ?? "");
        }}
        onError={() => {
          setPreviewFailed(true);
          if (fullImageUnavailable || fullImageFailed) markReady?.(loadKey ?? "");
        }}
        className={`size-full object-contain transition-opacity duration-200 ${
          previewLoaded && !previewFailed ? "opacity-100" : "opacity-0"
        }`}
      />
      {image && image !== preview && (
        <img
          ref={fullImageRef}
          src={image}
          alt=""
          aria-hidden="true"
          decoding="async"
          onLoad={() => {
            setFullImageLoaded(true);
            markCatalogImageSourceReady(image);
            markReady?.(loadKey ?? "");
          }}
          onError={() => {
            setFullImageFailed(true);
            if (previewLoaded) markReady?.(loadKey ?? "");
          }}
          className={`absolute inset-0 size-full object-contain transition-opacity duration-200 ${
            fullImageLoaded ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
      {allImagesFailed && (
        <div className="absolute inset-0 grid place-items-center bg-surface-2">
          <span className="text-xs text-muted-foreground">Imagen no disponible</span>
        </div>
      )}
    </div>
  );
}

function ProductImageLoader() {
  return (
    <div
      className="product-image-loader absolute inset-0 grid place-items-center"
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="product-image-loader__orbit">
          <div className="product-image-loader__cube">
            <span className="product-image-loader__face product-image-loader__face--front" />
            <span className="product-image-loader__face product-image-loader__face--right" />
            <span className="product-image-loader__face product-image-loader__face--top" />
          </div>
        </div>
        <span className="text-[10px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          Preparando imagen
        </span>
      </div>
    </div>
  );
}

export function ProductCatalogLoadingScreen({
  loaded,
  total,
  brandSlug,
}: {
  loaded: number;
  total: number;
  brandSlug?: BrandSlug;
}) {
  const progress = total ? Math.round((loaded / total) * 100) : 100;
  const logo = getCatalogLogo(brandSlug);

  return (
    <div className="catalog-image-loading-screen" role="status" aria-live="polite">
      <div className="catalog-image-loading-rings" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="catalog-image-loading-content">
        <div className="catalog-image-loading-orbit">
          <img src={logo} alt="" decoding="async" />
          <span className="catalog-image-loading-satellite" />
        </div>
        <p className="mt-7 text-xs font-medium tracking-[0.22em] text-muted-foreground uppercase">
          LRG Store Shop
        </p>
        <h2 className="mt-5 font-display text-xl font-semibold sm:text-2xl">
          Cargando
          <span className="catalog-image-loading-dots" aria-hidden="true">
            ...
          </span>
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          Preparando contenido visual para una mejor experiencia de navegación.
        </p>
        {total > 0 && (
          <>
            <div
              className="catalog-image-loading-progress mt-7"
              role="progressbar"
              aria-label="Imágenes del catálogo cargadas"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={loaded}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-3 text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              {loaded} / {total} imágenes listas
            </p>
          </>
        )}
      </div>
      <p className="catalog-image-loading-tagline">
        GAMING&nbsp;&nbsp;|&nbsp;&nbsp;PERFUMERÍA&nbsp;&nbsp;|&nbsp;&nbsp;DISEÑO WEB
      </p>
    </div>
  );
}

export function ProductCatalogStatusScreen({ brandSlug }: { brandSlug?: BrandSlug }) {
  const [secondsLeft, setSecondsLeft] = useState(5);
  const logo = getCatalogLogo(brandSlug);

  useEffect(() => {
    const countdown = window.setInterval(() => {
      setSecondsLeft((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    const redirect = window.setTimeout(() => window.location.replace("/"), 5000);

    return () => {
      window.clearInterval(countdown);
      window.clearTimeout(redirect);
    };
  }, []);

  return (
    <div className="catalog-image-loading-screen" role="alert" aria-live="assertive">
      <div className="catalog-image-loading-rings" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="catalog-image-loading-content">
        <div className="catalog-image-loading-orbit">
          <img src={logo} alt="" decoding="async" />
          <span className="catalog-image-loading-satellite" />
        </div>
        <p className="mt-7 text-xs font-medium tracking-[0.22em] text-muted-foreground uppercase">
          LRG Store Shop
        </p>
        <h1 className="mt-5 font-display text-xl font-semibold sm:text-2xl">
          Página en mantenimiento
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Este contenido no está disponible ahora. Volverás al inicio en {secondsLeft} segundos.
        </p>
        <button
          type="button"
          className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          onClick={() => window.location.replace("/")}
        >
          Ir al inicio
        </button>
      </div>
      <p className="catalog-image-loading-tagline">
        GAMING&nbsp;&nbsp;|&nbsp;&nbsp;PERFUMERÍA&nbsp;&nbsp;|&nbsp;&nbsp;DISEÑO WEB
      </p>
    </div>
  );
}

export function ProductImageLoadBoundary({
  imageIds,
  isPreparingImages = false,
  waitForImages = false,
  brandSlug,
  children,
}: {
  imageIds: string[];
  isPreparingImages?: boolean;
  waitForImages?: boolean;
  brandSlug?: BrandSlug;
  children: ReactNode;
}) {
  const trackedImageIds = Array.from(new Set(imageIds));
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(() => new Set());
  const [showLoadingScreen, setShowLoadingScreen] = useState(
    () => waitForImages || isPreparingImages || !isCatalogImageWarmupComplete(),
  );
  const loadedCount = trackedImageIds.filter((id) => loadedImageIds.has(id)).length;
  const markReady = useCallback(
    (id: string) => {
      if (!trackedImageIds.includes(id)) return;
      setLoadedImageIds((current) => {
        if (current.has(id)) return current;
        const next = new Set(current);
        next.add(id);
        return next;
      });
    },
    [trackedImageIds],
  );

  const contextValue = useMemo(
    () => ({ markReady, loadEagerly: waitForImages || showLoadingScreen }),
    [markReady, showLoadingScreen, waitForImages],
  );

  useEffect(() => {
    if (isPreparingImages) {
      setShowLoadingScreen(true);
      return;
    }
    if (!showLoadingScreen || loadedCount < trackedImageIds.length) return;
    const timeout = window.setTimeout(() => {
      completeCatalogImageWarmup();
      setShowLoadingScreen(false);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [isPreparingImages, loadedCount, showLoadingScreen, trackedImageIds.length]);

  useEffect(() => {
    if (!showLoadingScreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showLoadingScreen]);

  return (
    <ProductImageLoadContext.Provider value={contextValue}>
      {children}
      {showLoadingScreen && (
        <ProductCatalogLoadingScreen
          loaded={loadedCount}
          total={trackedImageIds.length}
          brandSlug={brandSlug}
        />
      )}
    </ProductImageLoadContext.Provider>
  );
}

function ProductPhoto({
  src,
  fallbackSrc,
  label,
  priority,
  loadKey,
}: {
  src: string;
  fallbackSrc?: string;
  label: string;
  priority: boolean;
  loadKey: string;
}) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [loaded, setLoaded] = useState(() => isCatalogImageSourceReady(src));
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const loadContext = useContext(ProductImageLoadContext);
  const markReady = loadContext?.markReady;

  const handleImageReady = useCallback(() => {
    setLoaded(true);
    markCatalogImageSourceReady(activeSrc);
    markReady?.(loadKey);
  }, [activeSrc, loadKey, markReady]);

  const handleImageError = useCallback(() => {
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setFailed(true);
    markReady?.(loadKey);
  }, [activeSrc, fallbackSrc, loadKey, markReady]);

  useEffect(() => {
    const imageElement = imageRef.current;
    if (!imageElement?.complete) return;
    if (imageElement.naturalWidth > 0) {
      handleImageReady();
    } else {
      handleImageError();
    }
  }, [activeSrc, handleImageError, handleImageReady]);

  if (failed) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-surface-2">
        <span className="text-xs text-muted-foreground">Imagen no disponible</span>
      </div>
    );
  }

  return (
    <>
      {!loaded && <ProductImageLoader />}
      <img
        ref={imageRef}
        src={activeSrc}
        alt={label}
        loading={loadContext?.loadEagerly || priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onLoad={handleImageReady}
        onError={handleImageError}
        className={`absolute inset-0 size-full object-contain transition-[opacity,transform] duration-200 ease-out ${
          loaded ? "scale-100 opacity-100" : "scale-[1.03] opacity-0"
        }`}
      />
    </>
  );
}

/**
 * Visual de producto generado a partir del identificador.
 * Un único componente para todas las marcas: cambia con los tokens del tema.
 */
export function ProductVisual({
  seed,
  label,
  image,
  fallbackImage,
  className,
  priority = false,
}: {
  seed: string;
  label: string;
  image?: string;
  fallbackImage?: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-[inherit] bg-surface-2", className)}
      aria-hidden="true"
    >
      {image ? (
        <ProductPhoto
          key={`${image}:${fallbackImage ?? ""}`}
          src={image}
          fallbackSrc={fallbackImage}
          label={label}
          priority={priority}
          loadKey={seed}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-surface-2">
          <span className="text-xs text-muted-foreground">Imagen no disponible</span>
        </div>
      )}
    </div>
  );
}
