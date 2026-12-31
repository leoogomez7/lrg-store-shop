import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { KindeProvider, useKindeAuth } from "@kinde-oss/kinde-auth-react";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";

import appCss from "../styles.css?url";
import logo from "../assets/logo.png";
import { reportClientError } from "../lib/error-reporting";
import { hasTursoAdminConfig, hasTursoConfig } from "../lib/db";
import { canonicalUrl } from "../lib/seo";
import { CartProvider } from "../store/cart";
import { Toaster } from "../components/ui/sonner";
import { Badge } from "../components/ui/badge";
import { ProductCatalogLoadingScreen } from "../components/common/product-visual";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { formatDate } from "../lib/format";
import {
  completeCatalogImageWarmup,
  isCatalogImageWarmupComplete,
  preloadCatalogImageSources,
} from "../lib/catalog-image-warmup";
import {
  KINDE_LOGOUT_REDIRECT_URI,
  getKindeConfig,
  getKindeRedirectUri,
  hasKindeConfig,
} from "../lib/kinde";
import {
  applyAdminSettings,
  brandList,
  getBrand,
  getBrandContactPresentation,
  getStoreShopContact,
  refreshBrandData,
} from "../config/brands";
import {
  ensureAdminSettings,
  initializeDatabase,
  loadAdminSettings,
  recordSiteVisit,
} from "../server/persistence";
import { catalogQueries, orderQueries } from "../services/catalog.service";
import { getAuthRole } from "../lib/auth-role";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

class RootErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  override state: { hasError: boolean } = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Root error boundary caught an exception", error, errorInfo);
    reportClientError(error, { boundary: "tanstack_root_error_boundary", errorInfo });
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="max-w-md text-center">
            <LoaderCircle className="mx-auto size-8 animate-spin text-primary" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
              Cargando contenido
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Recargá la página para volver a intentarlo.
            </p>
            <button
              type="button"
              className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              onClick={() => window.location.reload()}
            >
              Recargar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  useEffect(() => {
    reportClientError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <LoaderCircle className="mx-auto size-8 animate-spin text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
          No se pudo cargar la página
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Revisá la conexión e intentá nuevamente.
        </p>
        <button
          type="button"
          className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          onClick={reset}
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}

function DelayedNavigationLoading() {
  return <CatalogRouteLoading />;
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Don't block every document request on Turso being reachable. Settings are
  // initialized and loaded asynchronously in RootComponent after the page mounts.
  loader: () => ({ settings: [] }),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "google-site-verification",
        content: "T2IFNsSSGhSAF5JqtR-bhBUrI8t7y2jWNVRedEmgG7w",
      },
      { title: "LRG Store Shop" },
      {
        name: "description",
        content:
          "Un negocio, tres sectores: gaming, perfumería árabe y software. Conectá con tus pasiones y descubrí una nueva forma de potenciar tu día a día.",
      },
      { name: "author", content: "LRG Store Shop" },
      { property: "og:site_name", content: "LRG Store Shop" },
      { property: "og:title", content: "LRG Store Shop" },
      {
        property: "og:description",
        content:
          "Un negocio, tres sectores: gaming, perfumería árabe y software. Conectá con tus pasiones y descubrí una nueva forma de potenciar tu día a día.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "LRG Store Shop" },
      {
        name: "twitter:description",
        content:
          "Un negocio, tres sectores: gaming, perfumería árabe y software. Conectá con tus pasiones y descubrí una nueva forma de potenciar tu día a día.",
      },
      { property: "og:image", content: canonicalUrl(logo) },
      { property: "og:image:alt", content: "Logo de LRG Store Shop" },
      { name: "twitter:image", content: canonicalUrl(logo) },
      { name: "twitter:image:alt", content: "Logo de LRG Store Shop" },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.png",
        type: "image/png",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AuthenticatedCart({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useKindeAuth();
  return (
    <CartProvider
      user={user ? (user.email ? { id: user.id, email: user.email } : { id: user.id }) : null}
      isAuthenticated={isAuthenticated}
      isLoading={isLoading}
    >
      {children}
      <CustomerOrderStatusNotice />
    </CartProvider>
  );
}

function CatalogDataSync() {
  const queryClient = useQueryClient();
  const { data: revision } = useQuery({
    ...catalogQueries.productRevision(),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    throwOnError: false,
  });
  const previousRevision = useRef<string | null>(null);

  useEffect(() => {
    if (!revision || revision === "unavailable") return;
    if (previousRevision.current !== null && previousRevision.current !== revision) {
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["product"] });
    }
    previousRevision.current = revision;
  }, [queryClient, revision]);

  return null;
}

function CatalogImageWarmup({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [isReady, setIsReady] = useState(isCatalogImageWarmupComplete);
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [error, setError] = useState<Error | null>(null);
  const isCatalogRoute = (() => {
    const [firstSegment] = pathname.split("/").filter(Boolean);
    return pathname === "/" || pathname === "/productos" || Boolean(getBrand(firstSegment ?? ""));
  })();
  const brandSlug = getBrand(pathname.split("/").filter(Boolean)[0] ?? "")?.slug;

  const warmCatalog = useCallback(async () => {
    setError(null);
    setIsReady(false);

    try {
      const products = await queryClient.ensureQueryData(catalogQueries.catalogSummaries());
      const productIds = Array.from(
        new Set(products.map((product) => product.parentId ?? product.id.split("::")[0]!)),
      );
      const imageGroups: string[][] = [];
      for (let offset = 0; offset < productIds.length; offset += 40) {
        imageGroups.push(productIds.slice(offset, offset + 40));
      }

      const imagesByProduct = new Map<string, { image: string; fallbackImage?: string }>();
      for (let offset = 0; offset < imageGroups.length; offset += 4) {
        const groupResults = await Promise.all(
          imageGroups
            .slice(offset, offset + 4)
            .map((ids) => queryClient.fetchQuery(catalogQueries.cardImages(ids))),
        );
        for (const result of groupResults) {
          for (const [id, image] of Object.entries(result)) {
            imagesByProduct.set(id, image);
          }
        }
      }

      const imageSources = Array.from(imagesByProduct.values()).flatMap(
        ({ image, fallbackImage }) => (fallbackImage ? [image, fallbackImage] : [image]),
      );
      await preloadCatalogImageSources(imageSources, (loaded, total) => {
        setProgress({ loaded, total });
      });

      completeCatalogImageWarmup();
      setIsReady(true);
    } catch (warmupError) {
      const loadError =
        warmupError instanceof Error ? warmupError : new Error("No se pudo preparar el catálogo.");
      console.error("No se pudo preparar el catálogo:", loadError);
      setError(loadError);
    }
  }, [queryClient]);

  useEffect(() => {
    if (!isCatalogRoute) return;
    if (isCatalogImageWarmupComplete()) {
      setIsReady(true);
      return;
    }
    void warmCatalog();
  }, [isCatalogRoute, warmCatalog]);

  if (isCatalogRoute && !isReady) {
    if (error) {
      return (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-background px-6 text-center"
          role="alert"
        >
          <div className="max-w-md">
            <h1 className="text-xl font-semibold text-foreground">No se pudo cargar el catálogo</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Revisá tu conexión e intentá nuevamente.
            </p>
            <button
              type="button"
              className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              onClick={() => void warmCatalog()}
            >
              Reintentar
            </button>
          </div>
        </div>
      );
    }

    return (
      <ProductCatalogLoadingScreen
        loaded={progress.loaded}
        total={progress.total}
        brandSlug={brandSlug}
      />
    );
  }

  return children;
}

type CustomerOrderStatusChange = {
  id: string;
  date: string;
  deliveryStatus: string;
  paymentStatus: string;
  previousDeliveryStatus: string;
  previousPaymentStatus: string;
};

function CustomerOrderStatusNotice() {
  const { user, isAuthenticated } = useKindeAuth();
  const shouldCheckNotice =
    typeof window !== "undefined" &&
    Boolean(user?.email) &&
    getAuthRole() !== "admin" &&
    window.sessionStorage.getItem(
      `lrg_customer_order_status_notice_shown:${user?.email?.trim().toLowerCase()}`,
    ) !== "true";
  const { data: orders = [] } = useQuery({
    ...orderQueries.dashboard(),
    enabled: Boolean(isAuthenticated && user?.email && shouldCheckNotice),
  });
  const [changes, setChanges] = useState<CustomerOrderStatusChange[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated || !user?.email) return;
    if (getAuthRole() === "admin") return;

    const accountEmail = user.email.trim().toLowerCase();
    const noticeShownKey = `lrg_customer_order_status_notice_shown:${accountEmail}`;
    if (window.sessionStorage.getItem(noticeShownKey) === "true") return;

    const snapshotKey = `lrg_customer_order_status_snapshot:${accountEmail}`;
    const previousSnapshotRaw = window.localStorage.getItem(snapshotKey);
    const previousSnapshot = previousSnapshotRaw
      ? (JSON.parse(previousSnapshotRaw) as Record<
          string,
          { deliveryStatus?: string; paymentStatus?: string }
        >)
      : {};

    const nextSnapshot = Object.fromEntries(
      orders
        .filter((order) => order.email.toLowerCase() === accountEmail)
        .map((order) => [
          order.id,
          {
            deliveryStatus: order.deliveryStatus ?? "Pendiente",
            paymentStatus: order.paymentStatus ?? "Pendiente",
          },
        ]),
    );

    const nextChanges = orders
      .filter((order) => order.email.toLowerCase() === accountEmail)
      .filter((order) => {
        const previous = previousSnapshot[order.id];
        return (
          previous &&
          ((previous.deliveryStatus ?? "Pendiente") !== (order.deliveryStatus ?? "Pendiente") ||
            (previous.paymentStatus ?? "Pendiente") !== (order.paymentStatus ?? "Pendiente"))
        );
      })
      .map((order) => {
        const previous = previousSnapshot[order.id];
        return {
          id: order.id,
          date: order.date,
          deliveryStatus: order.deliveryStatus ?? "Pendiente",
          paymentStatus: order.paymentStatus ?? "Pendiente",
          previousDeliveryStatus: previous?.deliveryStatus ?? "Pendiente",
          previousPaymentStatus: previous?.paymentStatus ?? "Pendiente",
        };
      });

    window.localStorage.setItem(snapshotKey, JSON.stringify(nextSnapshot));
    if (nextChanges.length > 0) {
      window.sessionStorage.setItem(noticeShownKey, "true");
      setChanges(nextChanges);
    }
  }, [isAuthenticated, orders, user?.email]);

  return (
    <Dialog open={changes.length > 0} onOpenChange={(open) => !open && setChanges([])}>
      <DialogContent className="max-w-2xl overflow-hidden border-primary/40 bg-background/95 p-0 shadow-2xl shadow-primary/20">
        <div className="h-2 bg-primary" />
        <div className="p-6 sm:p-8">
          <DialogHeader>
            <div className="mb-3 flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-full bg-primary/15 text-primary">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <DialogTitle>Actualización de tus compras</DialogTitle>
                <DialogDescription>
                  Se actualizaron el envío o el pago de algunas compras.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="mt-5 space-y-3">
            {changes.map((change) => (
              <div key={change.id} className="rounded-xl border border-border/60 bg-surface/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Pedido {change.id}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(change.date)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">
                      Envío: {change.previousDeliveryStatus} → {change.deliveryStatus}
                    </Badge>
                    <Badge variant="outline">
                      Pago: {change.previousPaymentStatus} → {change.paymentStatus}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { settings } = Route.useLoaderData();
  const settingsApplied = useRef(false);
  if (!settingsApplied.current) {
    applyAdminSettings(settings);
    refreshBrandData();
    settingsApplied.current = true;
  }

  const { clientId, domain } = getKindeConfig();
  const redirectUri = getKindeRedirectUri("/login");
  const hasKindConfig = hasKindeConfig();

  useEffect(() => {
    if (!hasTursoConfig() && !hasTursoAdminConfig()) {
      return;
    }

    const brandPresentations = Object.fromEntries(
      brandList.map((brand) => [brand.slug, getBrandContactPresentation(brand.slug)]),
    );
    void initializeDatabase({ data: {} })
      .then(() =>
        ensureAdminSettings({
          data: {
            settings: [
              {
                settingKey: "lrg-store-shop-contact-v1",
                settingValue: JSON.stringify(getStoreShopContact()),
              },
              {
                settingKey: "lrg-brand-contact-presentation-v1",
                settingValue: JSON.stringify(brandPresentations),
              },
            ],
          },
        }),
      )
      .then(() => loadAdminSettings({ data: {} }))
      .then((settings) => {
        applyAdminSettings(settings);
        refreshBrandData();
        window.dispatchEvent(new Event("lrg-brand-data-updated"));
      })
      .catch((error) => {
        console.error("No se pudo inicializar la base de datos de Turso:", error);
      });
  }, []);

  useEffect(() => {
    if (!hasTursoAdminConfig()) {
      return;
    }

    const match = document.cookie.match(/(?:^|; )lrg_visitor_id=([^;]+)/);
    const visitorId = match?.[1] ? decodeURIComponent(match[1]) : crypto.randomUUID();
    if (!match?.[1]) {
      document.cookie = `lrg_visitor_id=${encodeURIComponent(visitorId)}; Max-Age=31536000; Path=/; SameSite=Lax`;
    }
    void recordSiteVisit({ data: { visitorId } });
  }, []);

  const appContent = (
    <QueryClientProvider client={queryClient}>
      <CatalogDataSync />
      <AuthenticatedCart>
        <CatalogImageWarmup>
          <Suspense fallback={<DelayedNavigationLoading />}>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <Outlet />
          </Suspense>
        </CatalogImageWarmup>
        <Toaster position="top-right" />
      </AuthenticatedCart>
    </QueryClientProvider>
  );

  if (!hasKindConfig) {
    return (
      <QueryClientProvider client={queryClient}>
        <CatalogDataSync />
        <CartProvider>
          <CatalogImageWarmup>
            <Suspense fallback={<DelayedNavigationLoading />}>
              <Outlet />
            </Suspense>
          </CatalogImageWarmup>
          <Toaster position="top-right" />
        </CartProvider>
      </QueryClientProvider>
    );
  }

  return (
    <RootErrorBoundary>
      <KindeProvider
        clientId={clientId}
        domain={domain}
        redirectUri={redirectUri ?? "http://localhost:5174/login"}
        logoutUri={KINDE_LOGOUT_REDIRECT_URI}
      >
        {appContent}
      </KindeProvider>
    </RootErrorBoundary>
  );
}
