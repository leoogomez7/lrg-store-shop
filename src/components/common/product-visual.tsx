import storeShopLogo from "@/assets/logo.png";
import arcadeLogo from "@/assets/logo-arcade.png";
import scentsLogo from "@/assets/logo-scents.png";
import webDeveloperLogo from "@/assets/logo-web-developer.png";
import type { BrandSlug } from "@/config/brands/types";
import { cn } from "@/lib/utils";
import { cropImageDataUrl } from "@/lib/image-processing";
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

const patterns = ["grid", "rings", "waves"] as const;
const croppedImageCache = new Map<string, string | null>();
const ProductImageLoadContext = createContext<{
  markReady: (id: string) => void;
  loadEagerly: boolean;
} | null>(null);

function hash(value: string) {
  let total = 0;
  for (let index = 0; index < value.length; index += 1) {
    total = (total + value.charCodeAt(index) * (index + 7)) % 997;
  }
  return total;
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
  const [processedImage, setProcessedImage] = useState<string | null>(() =>
    croppedImageCache.has(image) ? (croppedImageCache.get(image) ?? image) : null,
  );
  const [isProcessing, setIsProcessing] = useState(() => !croppedImageCache.has(image));

  useEffect(() => {
    if (croppedImageCache.has(image)) {
      setProcessedImage(croppedImageCache.get(image) ?? image);
      setIsProcessing(false);
      return;
    }

    let cancelled = false;
    cropImageDataUrl(image).then((result) => {
      const croppedResult = result === image ? null : result;
      croppedImageCache.set(image, croppedResult);
      if (!cancelled) {
        setProcessedImage(result);
        setIsProcessing(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [image]);

  return isProcessing ? (
    <div
      className={cn("size-full animate-pulse bg-surface-2", className)}
      aria-label={`Cargando imagen de ${label}`}
    />
  ) : (
    <img
      src={processedImage ?? image}
      alt={label}
      className={cn("size-full object-contain", className)}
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
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [fullImageLoaded, setFullImageLoaded] = useState(false);
  const [fullImageFailed, setFullImageFailed] = useState(false);

  if (!preview) return null;

  const fullImageUnavailable = !image || image === preview || fullImageFailed;
  const allImagesFailed = previewFailed && fullImageUnavailable;

  return (
    <div className={cn("relative size-full overflow-hidden", className)}>
      {!previewLoaded && !fullImageLoaded && !allImagesFailed && <ProductImageLoader />}
      <img
        src={preview}
        alt={label}
        decoding="async"
        onLoad={() => {
          setPreviewLoaded(true);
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
          src={image}
          alt=""
          aria-hidden="true"
          decoding="async"
          onLoad={() => {
            setFullImageLoaded(true);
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
  const logo =
    brandSlug === "arcade"
      ? arcadeLogo
      : brandSlug === "scents"
        ? scentsLogo
        : brandSlug === "web-developer"
          ? webDeveloperLogo
          : storeShopLogo;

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
          Preparando productos, gaming y fragancias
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

export function ProductImageLoadBoundary({
  imageIds,
  isPreparingImages = false,
  brandSlug,
  children,
}: {
  imageIds: string[];
  isPreparingImages?: boolean;
  brandSlug?: BrandSlug;
  children: ReactNode;
}) {
  const trackedImageIds = Array.from(new Set(imageIds));
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(() => new Set());
  const [showLoadingScreen, setShowLoadingScreen] = useState(true);
  const startedAt = useRef(Date.now());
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
    () => ({ markReady, loadEagerly: showLoadingScreen }),
    [markReady, showLoadingScreen],
  );

  useEffect(() => {
    if (!showLoadingScreen || loadedCount < trackedImageIds.length) return;
    if (isPreparingImages) return;
    const minimumDisplayTime = 700;
    const remaining = Math.max(0, minimumDisplayTime - (Date.now() - startedAt.current));
    const timeout = window.setTimeout(() => setShowLoadingScreen(false), remaining);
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
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const loadContext = useContext(ProductImageLoadContext);
  const markReady = loadContext?.markReady;

  const handleImageReady = useCallback(() => {
    setLoaded(true);
    markReady?.(loadKey);
  }, [loadKey, markReady]);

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
        className={`absolute inset-0 size-full object-contain transition-[opacity,transform] duration-500 ease-out ${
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
  const value = hash(seed);
  const pattern = patterns[value % patterns.length];
  const angle = 90 + (value % 180);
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
        <>
          <div
            className="absolute inset-0 opacity-90"
            style={{
              backgroundImage: `linear-gradient(${angle}deg, var(--brand) 0%, var(--brand-2) 100%)`,
            }}
          />
          <div className="absolute inset-0 mix-blend-soft-light opacity-70">
            {pattern === "grid" && (
              <div
                className="size-full"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.28) 1px, transparent 1px)",
                  backgroundSize: "26px 26px",
                }}
              />
            )}
            {pattern === "rings" && (
              <div
                className="size-full"
                style={{
                  backgroundImage:
                    "repeating-radial-gradient(circle at 30% 110%, rgba(255,255,255,.32) 0 2px, transparent 2px 22px)",
                }}
              />
            )}
            {pattern === "waves" && (
              <div
                className="size-full"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(115deg, rgba(255,255,255,.26) 0 2px, transparent 2px 18px)",
                }}
              />
            )}
          </div>
          <div className="absolute inset-0 bg-linear-to-t from-background/80 via-background/10 to-transparent" />
        </>
      )}
    </div>
  );
}
