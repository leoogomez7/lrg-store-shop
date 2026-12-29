import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  Filter,
  Heart,
  House,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Paperclip,
  Plus,
  Save,
  Search,
  Sheet as SheetIcon,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  User,
  X,
  LoaderCircle,
} from "lucide-react";
import { useKindeAuth } from "@kinde-oss/kinde-auth-react";
import { BrandHeader } from "@/components/layout/brand-header";
import { BrandFooter } from "@/components/layout/brand-footer";
import { KindeAuthGate } from "@/components/common/kinde-auth-gate";
import { ProductCard } from "@/components/product/product-card";
import { FilterChipList, type FilterChipItem } from "@/components/product/product-filters";
import { LoadingState } from "@/components/common/loading-state";
import { webDesignConfig } from "@/config/brands/web-developer.config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { brands } from "@/config/brands";
import { formatDate, formatPrice } from "@/lib/format";
import { getVisiblePaginationItems } from "@/lib/pagination";
import { extractStreetNumberFromResult, splitStreetAndNumber } from "@/lib/address";
import { logout } from "@/lib/auth";
import { KINDE_LOGOUT_REDIRECT_URI, getKindeRedirectUri } from "@/lib/kinde";
import {
  saveKindeUserToTurso,
  getUserProfile,
  updateUserProfile,
  getUserAddresses,
  saveUserAddress,
  updateUserAddress,
  deleteUserAddress,
  setPrimaryUserAddress,
} from "@/lib/user";
import { catalogQueries, orderQueries, orderService } from "@/services/catalog.service";
import type { Order, OrderAttachment } from "@/data/orders";
import { hydrateFavorites, subscribeToFavoriteChanges } from "@/lib/favorites";
import { clearAuthRole, getAuthRole } from "@/lib/auth-role";

function getStoreDisplayName(storeSlug: string) {
  const store = brands[storeSlug as keyof typeof brands];
  const fallback = store?.shortName ?? store?.name ?? storeSlug;
  return fallback.replace(/^LRG\s+/i, "").trim();
}

function getOrderStoreSummaries(order: Order) {
  const storeSlugs = Array.from(
    new Set(order.items.map((item) => item.brand).filter(Boolean)),
  ) as string[];
  const stores = storeSlugs.length > 0 ? storeSlugs : [order.brand];
  const isMultiStore = stores.length > 1;

  return stores.map((storeSlug) => {
    const storeItems = order.items.filter((item) => item.brand === storeSlug);
    const paymentMethods = Array.from(
      new Set(storeItems.map((item) => item.paymentMethod).filter(Boolean)),
    ) as string[];
    const shippingMethods = Array.from(
      new Set(storeItems.map((item) => item.shippingMethod).filter(Boolean)),
    ) as string[];

    return {
      slug: storeSlug,
      name: getStoreDisplayName(storeSlug),
      displayName: getStoreDisplayName(storeSlug),
      paymentMethod:
        paymentMethods.join(" | ") || (!isMultiStore ? order.paymentMethod : "No especificado"),
      shippingMethod:
        shippingMethods.join(" | ") || (!isMultiStore ? order.shippingMethod : "No especificado"),
    };
  });
}

function getOrderStoreLabel(order: Order) {
  const stores = getOrderStoreSummaries(order);
  return stores.map((store) => store.name).join(" / ");
}

function toggleOrderFilterOption(
  selected: string[],
  option: string,
  checked: boolean,
  options: string[],
): string[] {
  if (option === "all") return [];
  const next = checked
    ? Array.from(new Set([...selected, option]))
    : selected.filter((value) => value !== option);
  return options.every((availableOption) => next.includes(availableOption)) ? [] : next;
}

export const Route = createFileRoute("/cuenta")({
  beforeLoad: ({ location }) => {
    if (location.pathname === "/cuenta") {
      throw redirect({ to: "/cuenta/panel" });
    }
    return undefined as never;
  },
  head: () => ({
    meta: [
      { title: "Mi cuenta" },
      {
        name: "description",
        content: "Gestioná tus pedidos, direcciones, favoritos y datos personales.",
      },
      { property: "og:title", content: "Mi cuenta" },
      { property: "og:description", content: "Panel de cliente de LRG Store Shop." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "icon", href: "/favicon.png", type: "image/png" }],
  }),
  component: AccountPage,
});

type Address = {
  id?: string;
  label: string;
  value: string;
  references?: string;
  city?: string;
  street?: string;
  streetNumber?: string;
  floor?: string;
  apartment?: string;
  province?: string;
  postalCode?: string;
  isPrimary?: boolean;
};

export type AccountTab = "inicio" | "orders" | "profile" | "addresses" | "favorites";
type OrdersSort = "date-asc" | "date-desc" | "total-desc" | "total-asc";

export function AccountPageSection({ initialTab = "inicio" }: { initialTab?: AccountTab }) {
  const resolvedInitialTab: AccountTab = initialTab ?? "inicio";

  return (
    <KindeAuthGate fallback={<AccountAuthRedirect />}>
      {(auth) => <AccountAuthGuard auth={auth} initialTab={resolvedInitialTab} />}
    </KindeAuthGate>
  );
}

function AccountPage() {
  return <AccountPageSection />;
}

function AccountAuthRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate({ to: "/login", replace: true });
  }, [navigate]);

  return null;
}

function AccountAuthGuard({
  auth,
  initialTab,
}: {
  auth: ReturnType<typeof useKindeAuth>;
  initialTab?: AccountTab;
}) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (
      location.pathname.startsWith("/cuenta") &&
      typeof window !== "undefined" &&
      getAuthRole() === "admin"
    ) {
      navigate({ to: "/admin/panel", replace: true });
      return;
    }
    if (!auth.isLoading && !auth.isAuthenticated) {
      navigate({ to: "/login", replace: true });
    }
  }, [auth.isAuthenticated, auth.isLoading, location.pathname, navigate]);

  if (auth.isLoading) {
    return <LoadingState label="Cargando tu cuenta..." />;
  }

  if (!auth.isAuthenticated) {
    return null;
  }

  const resolvedInitialTab: AccountTab = initialTab ?? "inicio";
  return <AccountPageContent auth={auth} initialTab={resolvedInitialTab} />;
}

function AccountPageContent({
  auth,
  initialTab = "inicio",
}: {
  auth: ReturnType<typeof useKindeAuth> | null;
  initialTab?: AccountTab;
}) {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const { data: orders = [], isPending: ordersLoading } = useQuery({
    ...orderQueries.list(),
    enabled: activeTab === "orders",
  });
  const { data: products = [], isPending: productsLoading } = useQuery({
    ...catalogQueries.all(),
    enabled: activeTab === "favorites",
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    isAuthenticated,
    logout: kindeLogout,
  } = auth ?? {
    user: null,
    isAuthenticated: false,
    logout: async () => undefined,
  };
  const [userName, setUserName] = useState<string | null>(null);
  const [userGivenName, setUserGivenName] = useState<string>("");
  const [userFamilyName, setUserFamilyName] = useState<string>("");
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userPhone, setUserPhone] = useState<string>("");
  const [userDocument, setUserDocument] = useState<string>("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [receiptsOrder, setReceiptsOrder] = useState<Order | null>(null);
  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [pendingReceipts, setPendingReceipts] = useState<OrderAttachment[]>([]);
  const [isSavingReceipts, setIsSavingReceipts] = useState(false);
  const receiptsInputRef = useRef<HTMLInputElement | null>(null);
  const visibleOrders = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    return userEmail ? orders.filter((order) => order.email.toLowerCase() === userEmail) : [];
  }, [orders, user?.email]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(true);
  const favoriteProducts = products.filter((product) => favoriteIds.includes(product.id));
  const favoriteImageProductIds = Array.from(
    new Set(
      favoriteProducts
        .slice(0, 40)
        .map((product) => product.parentId ?? product.id.split("::")[0]!),
    ),
  );
  const { data: favoriteImages = {} } = useQuery(
    catalogQueries.cardImages(favoriteImageProductIds),
  );
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const primaryAddress = addresses.find((address) => address.isPrimary) ?? addresses[0] ?? null;
  const primaryAddressValue = addressesLoading
    ? "Cargando dirección..."
    : primaryAddress
      ? [primaryAddress.street, primaryAddress.streetNumber].filter(Boolean).join(" ") ||
        primaryAddress.value
      : "Sin dirección principal";
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addressLabel, setAddressLabel] = useState("");
  const [addressValue, setAddressValue] = useState("");
  const [addressReferences, setAddressReferences] = useState("");
  const [addressStreet, setAddressStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [addressFloor, setAddressFloor] = useState("");
  const [addressApartment, setAddressApartment] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressProvince, setAddressProvince] = useState("");
  const [addressPostalCode, setAddressPostalCode] = useState("");
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const addAddressFormRef = useRef<HTMLDivElement | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const savedProfileValues = useRef({ givenName: "", familyName: "", phone: "", document: "" });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMobileNavHidden, setIsMobileNavHidden] = useState(false);
  const [ordersPage, setOrdersPage] = useState(0);
  const [ordersPageSize, setOrdersPageSize] = useState<number>(16);
  const [ordersPageSizeInput, setOrdersPageSizeInput] = useState<string>("16");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [ordersPage, ordersPageSize]);

  const [ordersSort, setOrdersSort] = useState<OrdersSort>("date-desc");
  const [showOrdersSort, setShowOrdersSort] = useState(false);
  const [showOrdersFilters, setShowOrdersFilters] = useState(false);
  const [ordersStoreOpen, setOrdersStoreOpen] = useState(false);
  const [ordersDatesOpen, setOrdersDatesOpen] = useState(false);
  const [ordersShippingOpen, setOrdersShippingOpen] = useState(false);
  const [ordersPaymentStatusOpen, setOrdersPaymentStatusOpen] = useState(false);
  const [ordersDocumentsOpen, setOrdersDocumentsOpen] = useState(false);
  const [ordersReceiptsOpen, setOrdersReceiptsOpen] = useState(false);
  const [ordersTotalOpen, setOrdersTotalOpen] = useState(false);
  const [ordersBrandFilter, setOrdersBrandFilter] = useState<string[]>([]);
  const [ordersDateFrom, setOrdersDateFrom] = useState("");
  const [ordersDateTo, setOrdersDateTo] = useState("");
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<string[]>([]);
  const [ordersPaymentStatusFilter, setOrdersPaymentStatusFilter] = useState<string[]>([]);
  const [ordersDocumentsFilter, setOrdersDocumentsFilter] = useState<string[]>([]);
  const [ordersReceiptsFilter, setOrdersReceiptsFilter] = useState<string[]>([]);
  const [ordersTotalCurrencies, setOrdersTotalCurrencies] = useState<Array<"ARS" | "USD">>([
    "ARS",
    "USD",
  ]);
  const [ordersTotalMin, setOrdersTotalMin] = useState("");
  const [ordersTotalMax, setOrdersTotalMax] = useState("");
  const hasProfileChanges =
    userGivenName !== savedProfileValues.current.givenName ||
    userFamilyName !== savedProfileValues.current.familyName ||
    userPhone !== savedProfileValues.current.phone ||
    userDocument !== savedProfileValues.current.document;
  const isAdminUser = typeof window !== "undefined" && getAuthRole() === "admin";
  const accountDisplayName =
    [userGivenName, userFamilyName].filter(Boolean).join(" ").trim() ||
    [user?.givenName, user?.familyName].filter(Boolean).join(" ").trim() ||
    userName ||
    user?.email ||
    "Cliente";
  const handleLogout = async () => {
    setMobileMenuOpen(false);
    setLogoutOpen(false);
    setIsLoggingOut(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    await logout();
    if (typeof window !== "undefined") {
      clearAuthRole();
    }
    await kindeLogout({
      redirectUrl: KINDE_LOGOUT_REDIRECT_URI,
    });
    navigate({ to: "/login", replace: true });
  };
  const accountNavItems = [
    { key: "home", label: "Inicio", icon: House, route: "/", exact: true },
    {
      key: "admin-panel",
      label: "Panel administrativo",
      icon: LayoutDashboard,
      route: "/cuenta/panel",
      exact: true,
    },
    { key: "orders", label: "Compras", icon: ShoppingCart, route: "/cuenta/compras", exact: false },
    { key: "profile", label: "Perfil", icon: User, route: "/cuenta/perfil", exact: false },
    {
      key: "addresses",
      label: "Direcciones",
      icon: MapPin,
      route: "/cuenta/direcciones",
      exact: false,
    },
    { key: "favorites", label: "Favoritos", icon: Heart, route: "/cuenta/favoritos", exact: false },
  ] as const;

  type AccountNavKey = (typeof accountNavItems)[number]["key"];

  const resolveTabFromPath = (pathname: string): AccountTab => {
    if (pathname === "/cuenta/panel") return "inicio";
    if (pathname === "/cuenta/compras" || pathname === "/cuenta/pedidos") return "orders";
    if (pathname === "/cuenta/perfil") return "profile";
    if (pathname === "/cuenta/direcciones") return "addresses";
    if (pathname === "/cuenta/favoritos") return "favorites";
    return "inicio";
  };

  const filteredOrders = useMemo(() => {
    const totalMin = ordersTotalMin === "" ? null : Number(ordersTotalMin);
    const totalMax = ordersTotalMax === "" ? null : Number(ordersTotalMax);

    return visibleOrders
      .filter((order) => {
        if (ordersBrandFilter.length && !ordersBrandFilter.includes(order.brand)) return false;
        if (ordersDateFrom && order.date < ordersDateFrom) return false;
        if (ordersDateTo && order.date > ordersDateTo) return false;
        if (
          ordersStatusFilter.length &&
          !ordersStatusFilter.includes(order.deliveryStatus ?? "Pendiente")
        )
          return false;
        if (
          ordersPaymentStatusFilter.length &&
          !ordersPaymentStatusFilter.includes(order.paymentStatus ?? "Pendiente")
        )
          return false;
        if (
          ordersDocumentsFilter.length &&
          !ordersDocumentsFilter.includes(order.attachments?.length ? "yes" : "no")
        )
          return false;
        if (
          ordersReceiptsFilter.length &&
          !ordersReceiptsFilter.includes(order.paymentReceipts?.length ? "yes" : "no")
        )
          return false;
        if (totalMin !== null && Number.isFinite(totalMin) && order.total < totalMin) return false;
        if (totalMax !== null && Number.isFinite(totalMax) && order.total > totalMax) return false;
        return true;
      })
      .sort((firstOrder, secondOrder) => {
        if (ordersSort === "total-desc") return secondOrder.total - firstOrder.total;
        if (ordersSort === "total-asc") return firstOrder.total - secondOrder.total;
        const dateDifference =
          new Date(firstOrder.date).getTime() - new Date(secondOrder.date).getTime();
        return ordersSort === "date-asc" ? dateDifference : -dateDifference;
      });
  }, [
    visibleOrders,
    ordersSort,
    ordersBrandFilter,
    ordersDateFrom,
    ordersDateTo,
    ordersStatusFilter,
    ordersPaymentStatusFilter,
    ordersDocumentsFilter,
    ordersReceiptsFilter,
    ordersTotalMin,
    ordersTotalMax,
  ]);
  const paginatedOrders = useMemo(() => {
    if (!ordersPageSize || ordersPageSize <= 0) return [] as typeof visibleOrders;
    return filteredOrders.slice(
      ordersPage * ordersPageSize,
      ordersPage * ordersPageSize + ordersPageSize,
    );
  }, [filteredOrders, ordersPage, ordersPageSize]);
  const totalOrdersPages =
    ordersPageSize && ordersPageSize > 0
      ? Math.max(1, Math.ceil(filteredOrders.length / ordersPageSize))
      : 1;
  const hasNextPage = ordersPage + 1 < totalOrdersPages;
  const hasPreviousPage = ordersPage > 0;
  const canEditOrdersPageSize = true;
  const goToOrdersPage = (nextPage: number) => {
    setOrdersPage(nextPage);
    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "smooth" }));
  };
  const ordersFilterCount =
    ordersBrandFilter.length +
    (ordersDateFrom ? 1 : 0) +
    (ordersDateTo ? 1 : 0) +
    ordersStatusFilter.length +
    ordersPaymentStatusFilter.length +
    ordersDocumentsFilter.length +
    ordersReceiptsFilter.length +
    (ordersTotalMin ? 1 : 0) +
    (ordersTotalMax ? 1 : 0);
  const ordersTotalLimit = Math.max(1, ...visibleOrders.map((order) => order.total));
  const ordersTotalMinValue = ordersTotalMin === "" ? 0 : Number(ordersTotalMin);
  const ordersTotalMaxValue = ordersTotalMax === "" ? ordersTotalLimit : Number(ordersTotalMax);
  const ordersTotalCurrencyLabel =
    ordersTotalCurrencies.length === 2 ? "$/USD" : ordersTotalCurrencies[0] === "USD" ? "USD" : "$";
  const detailsStoreSummaries = detailsOrder ? getOrderStoreSummaries(detailsOrder) : [];

  const resetOrderFilters = () => {
    setOrdersBrandFilter([]);
    setOrdersDateFrom("");
    setOrdersDateTo("");
    setOrdersStatusFilter([]);
    setOrdersPaymentStatusFilter([]);
    setOrdersDocumentsFilter([]);
    setOrdersReceiptsFilter([]);
    setOrdersTotalCurrencies(["ARS", "USD"]);
    setOrdersTotalMin("");
    setOrdersTotalMax("");
  };

  const orderFilterChips: FilterChipItem[] = [
    ...ordersBrandFilter.map((value) => ({
      key: `store-${value}`,
      label: `LRG ${brands[value as keyof typeof brands]?.shortName ?? value}`,
      onRemove: () => setOrdersBrandFilter((current) => current.filter((item) => item !== value)),
    })),
    ...(ordersDateFrom
      ? [
          {
            key: "date-from",
            label: `Desde ${ordersDateFrom}`,
            onRemove: () => setOrdersDateFrom(""),
          },
        ]
      : []),
    ...(ordersDateTo
      ? [{ key: "date-to", label: `Hasta ${ordersDateTo}`, onRemove: () => setOrdersDateTo("") }]
      : []),
    ...ordersStatusFilter.map((value) => ({
      key: `shipping-status-${value}`,
      label: `Envío: ${value}`,
      onRemove: () => setOrdersStatusFilter((current) => current.filter((item) => item !== value)),
    })),
    ...ordersPaymentStatusFilter.map((value) => ({
      key: `payment-status-${value}`,
      label: `Pago: ${value}`,
      onRemove: () =>
        setOrdersPaymentStatusFilter((current) => current.filter((item) => item !== value)),
    })),
    ...ordersDocumentsFilter.map((value) => ({
      key: `documents-${value}`,
      label: value === "yes" ? "Con adjuntos" : "Sin adjuntos",
      onRemove: () =>
        setOrdersDocumentsFilter((current) => current.filter((item) => item !== value)),
    })),
    ...ordersReceiptsFilter.map((value) => ({
      key: `receipts-${value}`,
      label: value === "yes" ? "Con comprobantes" : "Sin comprobantes",
      onRemove: () =>
        setOrdersReceiptsFilter((current) => current.filter((item) => item !== value)),
    })),
    ...(ordersTotalMin
      ? [
          {
            key: "total-min",
            label: `Desde $${ordersTotalMin}`,
            onRemove: () => setOrdersTotalMin(""),
          },
        ]
      : []),
    ...(ordersTotalMax
      ? [
          {
            key: "total-max",
            label: `Hasta $${ordersTotalMax}`,
            onRemove: () => setOrdersTotalMax(""),
          },
        ]
      : []),
    ...(ordersTotalCurrencies.length === 1
      ? [
          {
            key: `total-currency-${ordersTotalCurrencies[0]}`,
            label: ordersTotalCurrencies[0] === "ARS" ? "$ (ARS)" : "USD (Dólar)",
            onRemove: () => setOrdersTotalCurrencies(["ARS", "USD"]),
          },
        ]
      : []),
  ];

  const exportOrdersExcel = async () => {
    const XLSX = await import("xlsx");
    const rows: (string | number)[][] = [
      ["Pedido", "Tienda", "Fecha de compra", "Estado de envío", "Estado de pago", "Total"],
      ...visibleOrders.map((order) => [
        order.id,
        getOrderStoreLabel(order),
        order.date,
        order.deliveryStatus ?? "Pendiente",
        order.paymentStatus ?? "Pendiente",
        order.total,
      ]),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Compras");
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `compras_${date}.xlsx`);
  };

  const exportOrdersPdf = () => {
    const rows = visibleOrders.map((order) => [
      order.id,
      getOrderStoreLabel(order),
      order.date,
      order.deliveryStatus ?? "Pendiente",
      order.paymentStatus ?? "Pendiente",
      order.total,
    ]);

    const tableHtml = `
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            table { border-collapse: collapse; width: 100%; font-size: 12px; }
            th, td { border: 1px solid #d4d4d4; padding: 8px; text-align: left; }
            th { background: #f3f3f3; }
          </style>
        </head>
        <body>
          <h2>Compras</h2>
          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Tienda</th>
                <th>Fecha de compra</th>
                <th>Estado de envío</th>
                <th>Estado de pago</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (row) =>
                    `<tr>${row
                      .map(
                        (cell) =>
                          `<td>${String(cell).replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>`,
                      )
                      .join("")}</tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const date = new Date().toISOString().slice(0, 10);
    printWindow.document.title = `compras_${date}`;
    printWindow.document.write(tableHtml);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  useEffect(() => {
    setOrdersPage((currentPage) => Math.min(currentPage, Math.max(0, totalOrdersPages - 1)));
  }, [totalOrdersPages]);

  useEffect(() => {
    setOrdersPage(0);
  }, [
    ordersSort,
    ordersBrandFilter,
    ordersDateFrom,
    ordersDateTo,
    ordersStatusFilter,
    ordersTotalMin,
    ordersTotalMax,
  ]);

  useEffect(() => {
    setMobileMenuOpen(false);
    if (location.pathname !== "/cuenta" && !location.pathname.startsWith("/cuenta/")) return;
    setActiveTab(resolveTabFromPath(location.pathname));
  }, [location.pathname]);

  useEffect(() => {
    const updateMobileNavVisibility = () => {
      const isAtPageEnd =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      setIsMobileNavHidden(isAtPageEnd);
    };

    window.addEventListener("scroll", updateMobileNavVisibility, { passive: true });
    window.addEventListener("resize", updateMobileNavVisibility);
    updateMobileNavVisibility();
    return () => {
      window.removeEventListener("scroll", updateMobileNavVisibility);
      window.removeEventListener("resize", updateMobileNavVisibility);
    };
  }, []);

  const handleTabChange = (tab: AccountNavKey) => {
    if (tab === "home") {
      navigate({ to: "/", replace: false });
      return;
    }

    if (tab === "admin-panel") {
      navigate({ to: "/cuenta/panel", replace: false });
      return;
    }

    const routeMap: Record<AccountTab, string> = {
      inicio: "/cuenta/panel",
      orders: "/cuenta/compras",
      profile: "/cuenta/perfil",
      addresses: "/cuenta/direcciones",
      favorites: "/cuenta/favoritos",
    };

    const nextRoute = routeMap[tab];
    setActiveTab(tab);
    if (location.pathname !== nextRoute) {
      navigate({ to: nextRoute, replace: false });
    }
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      const nextGivenName = user.givenName ?? "";
      const nextFamilyName = user.familyName ?? "";
      const nextFullName = [nextGivenName, nextFamilyName].filter(Boolean).join(" ").trim();
      setUserGivenName(nextGivenName);
      setUserFamilyName(nextFamilyName);
      savedProfileValues.current = {
        givenName: nextGivenName,
        familyName: nextFamilyName,
        phone: "",
        document: "",
      };
      setUserName(nextFullName || user.email || null);

      // Cargar perfil desde BD
      getUserProfile({ data: { userId: user.id } })
        .then((profile) => {
          if (profile) {
            const profileGivenName = profile.givenName ?? "";
            const profileFamilyName = profile.familyName ?? "";
            const profileFullName = [profileGivenName, profileFamilyName]
              .filter(Boolean)
              .join(" ")
              .trim();

            setUserGivenName(profileGivenName || nextGivenName);
            setUserFamilyName(profileFamilyName || nextFamilyName);
            setUserName(profileFullName || nextFullName || user.email || null);
            setUserEmail(profile.email ?? user.email ?? "");
            setUserPhone(profile.phone ?? "");
            setUserDocument(profile.document ?? "");
            savedProfileValues.current = {
              givenName: profileGivenName || nextGivenName,
              familyName: profileFamilyName || nextFamilyName,
              phone: profile.phone ?? "",
              document: profile.document ?? "",
            };
          } else {
            setUserEmail(user.email ?? "");
          }
          setProfileLoaded(true);
        })
        .catch(() => {
          setProfileLoaded(true);
        });
    } else {
      setProfileLoaded(false);
      setUserName(null);
      setUserGivenName("");
      setUserFamilyName("");
      setUserEmail("");
      setUserPhone("");
      setUserDocument("");
      savedProfileValues.current = { givenName: "", familyName: "", phone: "", document: "" };
    }
  }, [user, isAuthenticated]);

  useEffect(() => {
    if (!user?.id) {
      setFavoritesLoading(false);
      return;
    }
    let active = true;
    const unsubscribe = subscribeToFavoriteChanges(user.id, setFavoriteIds);
    setFavoritesLoading(true);
    void hydrateFavorites(user.id)
      .then((nextFavoriteIds) => {
        if (active) setFavoriteIds(nextFavoriteIds);
      })
      .finally(() => {
        if (active) setFavoritesLoading(false);
      });

    // Cargar direcciones guardadas desde la BD
    setAddressesLoading(true);
    void getUserAddresses({ data: { userId: user.id } })
      .then((addresses) => {
        setAddresses(
          addresses.map((addr) => ({
            ...(addr.id !== undefined ? { id: addr.id } : {}),
            label: addr.label,
            value: addr.value,
            city: addr.city,
            street: addr.street,
            streetNumber: addr.streetNumber,
            floor: addr.floor,
            apartment: addr.apartment,
            province: addr.province,
            postalCode: addr.postalCode,
            isPrimary: Boolean(addr.isPrimary),
          })) as Address[],
        );
      })
      .finally(() => setAddressesLoading(false));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id]);

  const getUserInitials = () => {
    const safeUserName = accountDisplayName === "Cargando..." ? "" : accountDisplayName;
    if (!safeUserName) return "C";
    const names = safeUserName.trim().split(/\s+/).filter(Boolean);
    const first = names[0]?.[0] ?? "";
    const last = names[names.length - 1]?.[0] ?? "";
    if (names.length === 1) return names[0]?.slice(0, 2).toUpperCase() || "C";
    return `${first}${last}`.toUpperCase();
  };

  useEffect(() => {
    setAddressValue((current) => current.trim());
  }, []);

  const renderAccountContent = () => {
    if (activeTab === "inicio") {
      return (
        <div className="space-y-6">
          <div className="space-y-6">
            <div className="mb-6">
              <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Mi cuenta</p>
              <h1 className="mt-2 text-3xl font-semibold">Panel administrativo</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Administrá tus compras, favoritos y tus datos personales.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <a
                href="/cuenta/compras"
                className="glass-panel flex min-h-36.5 flex-col justify-between rounded-2xl p-4 text-left transition hover:border-border/60"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                    <ShoppingCart className="size-4" />
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Pedidos
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold">{visibleOrders.length}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Compras</p>
                </div>
              </a>
              <a
                href="/cuenta/perfil"
                className="glass-panel flex min-h-36.5 flex-col justify-between rounded-2xl p-4 text-left transition hover:border-border/60"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                    <User className="size-4" />
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Perfil
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-base font-medium">Editar información</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Datos personales</p>
                </div>
              </a>
              <a
                href="/cuenta/direcciones"
                className="glass-panel flex min-h-36.5 flex-col justify-between rounded-2xl p-4 text-left transition hover:border-border/60"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                    <MapPin className="size-4" />
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Direcciones
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold">{addresses.length}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Guardadas</p>
                </div>
              </a>
              <a
                href="/cuenta/favoritos"
                className="glass-panel flex min-h-36.5 flex-col justify-between rounded-2xl p-4 text-left transition hover:border-border/60"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Heart className="size-4" />
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Favoritos
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold">{favoriteIds.length}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Productos guardados</p>
                </div>
              </a>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === "orders") {
      return (
        <div className="space-y-4">
          <div className="mb-2">
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Mis pedidos</p>
            <h1 className="mt-2 text-3xl font-semibold">Compras</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="order-2 relative min-w-0 basis-full flex-1 sm:basis-auto">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar pedido"
                className="h-9 pl-9"
                readOnly
                aria-label="Buscar pedido"
              />
            </div>

            <div className="order-3 flex basis-full flex-wrap items-center justify-start gap-2 sm:basis-auto sm:shrink-0 sm:justify-end">
              <Dialog open={showOrdersSort} onOpenChange={setShowOrdersSort}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 shrink-0 gap-1.5 px-2.5"
                    aria-expanded={showOrdersSort}
                  >
                    <ArrowUpDown className="size-4 text-white" />
                    Ordenar por
                  </Button>
                </DialogTrigger>

                <DialogContent className="max-w-md rounded-3xl border border-border/60 bg-background p-5 shadow-2xl">
                  <DialogHeader className="space-y-2">
                    <DialogTitle>Ordenar por</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-1 pt-2">
                    {[
                      {
                        value: "date-asc" as OrdersSort,
                        label: "Fecha de compra: antigua a reciente",
                      },
                      {
                        value: "date-desc" as OrdersSort,
                        label: "Fecha de compra: reciente a antigua",
                      },
                      {
                        value: "total-desc" as OrdersSort,
                        label: "Total gastado: mayor a menor",
                      },
                      {
                        value: "total-asc" as OrdersSort,
                        label: "Total gastado: menor a mayor",
                      },
                    ].map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setOrdersSort(item.value);
                          setShowOrdersSort(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2 ${
                          ordersSort === item.value
                            ? "bg-surface-2 text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        <span>{item.label}</span>
                        {ordersSort === item.value && <span aria-hidden="true">✓</span>}
                      </button>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={showOrdersFilters} onOpenChange={setShowOrdersFilters}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 shrink-0 gap-1.5 px-2.5"
                    aria-expanded={showOrdersFilters}
                  >
                    <Filter className="size-4 text-white" />
                    Filtros
                  </Button>
                </DialogTrigger>

                <DialogContent className="max-h-[min(92vh,46rem)] max-w-md overflow-y-auto rounded-3xl border border-border/60 bg-background p-5 shadow-2xl">
                  <DialogHeader className="space-y-2 text-left">
                    <DialogTitle className="text-lg font-semibold leading-tight">
                      Filtros
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-6 pt-2">
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersStoreOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersStoreOpen}
                        aria-controls="orders-store-list"
                      >
                        <span>Tienda</span>
                        {ordersBrandFilter.length > 0 && (
                          <Badge variant="secondary">{ordersBrandFilter.length}</Badge>
                        )}
                        {ordersStoreOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersStoreOpen && (
                        <div id="orders-store-list" className="space-y-2.5">
                          <label className="flex cursor-pointer items-start gap-3 text-sm">
                            <Checkbox
                              checked={ordersBrandFilter.length === 0}
                              onCheckedChange={() => setOrdersBrandFilter([])}
                            />
                            <span className="font-medium">Todos</span>
                          </label>
                          {Object.entries(brands).map(([brandSlug, brand]) => (
                            <label
                              key={brandSlug}
                              className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                            >
                              <Checkbox
                                checked={ordersBrandFilter.includes(brandSlug)}
                                onCheckedChange={(checked) =>
                                  setOrdersBrandFilter(
                                    toggleOrderFilterOption(
                                      ordersBrandFilter,
                                      brandSlug,
                                      checked === true,
                                      Object.keys(brands),
                                    ),
                                  )
                                }
                              />
                              <span className="font-medium">{getStoreDisplayName(brandSlug)}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersDatesOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersDatesOpen}
                        aria-controls="orders-date-list"
                      >
                        <span>Fecha de compra</span>
                        {(ordersDateFrom || ordersDateTo) && <Badge variant="secondary">2</Badge>}
                        {ordersDatesOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersDatesOpen && (
                        <div id="orders-date-list" className="grid gap-3 sm:grid-cols-2">
                          <label className="space-y-1 text-xs text-muted-foreground">
                            <span>Desde</span>
                            <Input
                              type="date"
                              value={ordersDateFrom}
                              onChange={(event) => setOrdersDateFrom(event.target.value)}
                              className="h-8 bg-background"
                              aria-label="Fecha de compra desde"
                            />
                          </label>
                          <label className="space-y-1 text-xs text-muted-foreground">
                            <span>Hasta</span>
                            <Input
                              type="date"
                              value={ordersDateTo}
                              onChange={(event) => setOrdersDateTo(event.target.value)}
                              className="h-8 bg-background"
                              aria-label="Fecha de compra hasta"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersShippingOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersShippingOpen}
                        aria-controls="orders-shipping-list"
                      >
                        <span>Estado de envío</span>
                        {ordersStatusFilter.length > 0 && (
                          <Badge variant="secondary">{ordersStatusFilter.length}</Badge>
                        )}
                        {ordersShippingOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersShippingOpen && (
                        <div id="orders-shipping-list" className="space-y-2.5">
                          {(
                            [
                              ["all", "Todos"],
                              ["Pendiente", "Pendiente"],
                              ["Enviado", "Enviado"],
                            ] as const
                          ).map(([value, label]) => (
                            <label
                              key={value}
                              className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                            >
                              <Checkbox
                                checked={
                                  value === "all"
                                    ? ordersStatusFilter.length === 0
                                    : ordersStatusFilter.includes(value)
                                }
                                onCheckedChange={(checked) =>
                                  setOrdersStatusFilter(
                                    toggleOrderFilterOption(
                                      ordersStatusFilter,
                                      value,
                                      checked === true,
                                      ["Pendiente", "Enviado"],
                                    ),
                                  )
                                }
                              />
                              <span className="font-medium">{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersPaymentStatusOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersPaymentStatusOpen}
                        aria-controls="orders-payment-status-list"
                      >
                        <span>Estado de pago</span>
                        {ordersPaymentStatusFilter.length > 0 && (
                          <Badge variant="secondary">{ordersPaymentStatusFilter.length}</Badge>
                        )}
                        {ordersPaymentStatusOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersPaymentStatusOpen && (
                        <div id="orders-payment-status-list" className="space-y-2.5">
                          {(
                            [
                              ["all", "Todos"],
                              ["Pendiente", "Pendiente"],
                              ["Pagado", "Pagado"],
                              ["Cancelado", "Cancelado"],
                            ] as const
                          ).map(([value, label]) => (
                            <label
                              key={value}
                              className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                            >
                              <Checkbox
                                checked={
                                  value === "all"
                                    ? ordersPaymentStatusFilter.length === 0
                                    : ordersPaymentStatusFilter.includes(value)
                                }
                                onCheckedChange={(checked) =>
                                  setOrdersPaymentStatusFilter(
                                    toggleOrderFilterOption(
                                      ordersPaymentStatusFilter,
                                      value,
                                      checked === true,
                                      ["Pendiente", "Pagado", "Cancelado"],
                                    ),
                                  )
                                }
                              />
                              <span className="font-medium">{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersDocumentsOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersDocumentsOpen}
                        aria-controls="orders-documents-list"
                      >
                        <span>Documentos</span>
                        {ordersDocumentsFilter.length > 0 && (
                          <Badge variant="secondary">{ordersDocumentsFilter.length}</Badge>
                        )}
                        {ordersDocumentsOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersDocumentsOpen && (
                        <div id="orders-documents-list" className="space-y-2.5">
                          {(
                            [
                              ["all", "Todos"],
                              ["yes", "Con adjuntos"],
                              ["no", "Sin adjuntos"],
                            ] as const
                          ).map(([value, label]) => (
                            <label
                              key={value}
                              className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                            >
                              <Checkbox
                                checked={
                                  value === "all"
                                    ? ordersDocumentsFilter.length === 0
                                    : ordersDocumentsFilter.includes(value)
                                }
                                onCheckedChange={(checked) =>
                                  setOrdersDocumentsFilter(
                                    toggleOrderFilterOption(
                                      ordersDocumentsFilter,
                                      value,
                                      checked === true,
                                      ["yes", "no"],
                                    ),
                                  )
                                }
                              />
                              <span className="font-medium">{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersReceiptsOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersReceiptsOpen}
                        aria-controls="orders-receipts-list"
                      >
                        <span>Comprobantes</span>
                        {ordersReceiptsFilter.length > 0 && (
                          <Badge variant="secondary">{ordersReceiptsFilter.length}</Badge>
                        )}
                        {ordersReceiptsOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersReceiptsOpen && (
                        <div id="orders-receipts-list" className="space-y-2.5">
                          {(
                            [
                              ["all", "Todos"],
                              ["yes", "Con comprobantes"],
                              ["no", "Sin comprobantes"],
                            ] as const
                          ).map(([value, label]) => (
                            <label
                              key={value}
                              className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                            >
                              <Checkbox
                                checked={
                                  value === "all"
                                    ? ordersReceiptsFilter.length === 0
                                    : ordersReceiptsFilter.includes(value)
                                }
                                onCheckedChange={(checked) =>
                                  setOrdersReceiptsFilter(
                                    toggleOrderFilterOption(
                                      ordersReceiptsFilter,
                                      value,
                                      checked === true,
                                      ["yes", "no"],
                                    ),
                                  )
                                }
                              />
                              <span className="font-medium">{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setOrdersTotalOpen((current) => !current)}
                        className="flex items-center gap-2 text-sm font-medium"
                        aria-expanded={ordersTotalOpen}
                        aria-controls="orders-total-list"
                      >
                        <span>Total gastado</span>
                        {(ordersTotalMin || ordersTotalMax) && (
                          <Badge variant="secondary">
                            {(ordersTotalMin ? 1 : 0) + (ordersTotalMax ? 1 : 0)}
                          </Badge>
                        )}
                        {ordersTotalOpen ? (
                          <ChevronUp className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {ordersTotalOpen && (
                        <div id="orders-total-list" className="space-y-3">
                          <div className="space-y-2.5">
                            {(["ARS", "USD"] as const).map((currency) => (
                              <label
                                key={currency}
                                className="flex cursor-pointer items-start gap-3 text-sm transition-opacity hover:opacity-80"
                              >
                                <Checkbox
                                  checked={ordersTotalCurrencies.includes(currency)}
                                  onCheckedChange={(checked) => {
                                    setOrdersTotalCurrencies((current) =>
                                      checked
                                        ? Array.from(new Set([...current, currency]))
                                        : current.length === 1
                                          ? current
                                          : current.filter((value) => value !== currency),
                                    );
                                  }}
                                />
                                <span className="font-medium">
                                  {currency === "ARS" ? "$ (ARS)" : "USD (Dólar)"}
                                </span>
                              </label>
                            ))}
                          </div>
                          <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-foreground/90">
                            <label className="flex shrink-0 items-center gap-2">
                              <span>Desde {ordersTotalCurrencyLabel}</span>
                              <Input
                                type="number"
                                min={0}
                                max={ordersTotalLimit}
                                value={ordersTotalMin || 0}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  if (!Number.isFinite(value)) return;
                                  setOrdersTotalMin(
                                    String(Math.min(Math.max(0, value), ordersTotalMaxValue)),
                                  );
                                }}
                                className="h-8 w-20 px-2 sm:w-24"
                                aria-label="Total gastado mínimo"
                              />
                            </label>
                            <label className="flex shrink-0 items-center justify-end gap-2">
                              <span>Hasta {ordersTotalCurrencyLabel}</span>
                              <Input
                                type="number"
                                min={0}
                                max={ordersTotalLimit}
                                value={ordersTotalMax || ordersTotalLimit}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  if (!Number.isFinite(value)) return;
                                  setOrdersTotalMax(
                                    String(
                                      Math.max(
                                        Math.min(ordersTotalLimit, value),
                                        ordersTotalMinValue,
                                      ),
                                    ),
                                  );
                                }}
                                className="h-8 w-20 px-2 sm:w-24"
                                aria-label="Total gastado máximo"
                              />
                            </label>
                          </div>
                          <Slider
                            min={0}
                            max={ordersTotalLimit}
                            step={Math.max(1, Math.round(ordersTotalLimit / 100))}
                            value={[ordersTotalMinValue, ordersTotalMaxValue]}
                            onValueChange={(value) => {
                              const nextMin = value[0] ?? 0;
                              const nextMax = value[1] ?? ordersTotalLimit;
                              setOrdersTotalMin(nextMin > 0 ? String(nextMin) : "");
                              setOrdersTotalMax(nextMax < ordersTotalLimit ? String(nextMax) : "");
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-4">
                      <p className="text-xs text-muted-foreground">
                        {filteredOrders.length} compras encontradas
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={resetOrderFilters}
                        disabled={ordersFilterCount === 0}
                        className="ml-auto flex h-8 px-2 text-xs"
                      >
                        <X className="mr-1 size-3.5" /> Limpiar
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Button
                type="button"
                onClick={exportOrdersExcel}
                className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-none hover:bg-emerald-700"
              >
                <SheetIcon className="size-4" />
                Exportar Excel
              </Button>

              <Button
                type="button"
                onClick={exportOrdersPdf}
                className="inline-flex items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-none hover:bg-red-700"
              >
                <FileText className="size-4" />
                Exportar PDF
              </Button>
            </div>
          </div>

          <FilterChipList chips={orderFilterChips} className="-my-2" />
          <div className="glass-panel overflow-visible rounded-2xl">
            <Table
              hideScrollbarOnMobile
              alwaysShowScrollbarOnDesktop
              stickyHeader
              stickyScrollbar
              containerClassName="[touch-action:pan-x_pan-y] overflow-x-auto overflow-y-visible"
              className="w-full text-sm [&_td]:text-center [&_td]:align-middle [&_th]:align-middle [&_td]:py-2 [&_th]:py-2"
            >
              <TableHeader className="[&_th]:bg-surface-2 [&_th]:text-center [&_th]:text-sm [&_th]:font-medium [&_th]:text-foreground/90 [&_th]:shadow-[0_1px_0_var(--border)]">
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Tienda</TableHead>
                  <TableHead>Fecha de compra</TableHead>
                  <TableHead>Estado de envío</TableHead>
                  <TableHead>Estado de pago</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead>Detalle compra</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordersLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      Cargando compras...
                    </TableCell>
                  </TableRow>
                ) : filteredOrders.length > 0 ? (
                  paginatedOrders.map((order) => (
                    <TableRow
                      key={order.id}
                      onClick={(event) => {
                        if (
                          (event.target as HTMLElement).closest("button, input, [role=combobox], a")
                        )
                          return;
                        setDetailsOrder(order);
                      }}
                      className="cursor-pointer hover:bg-transparent"
                    >
                      <TableCell className="font-medium">{order.id}</TableCell>
                      <TableCell>{getOrderStoreLabel(order)}</TableCell>
                      <TableCell>{formatDate(order.date)}</TableCell>
                      <TableCell onClick={(event) => event.stopPropagation()}>
                        {(() => {
                          const deliveryStatus = (order.deliveryStatus ?? "Pendiente").trim();
                          const normalizedDeliveryStatus = deliveryStatus.toLowerCase();

                          return (
                            <Badge
                              className="capitalize"
                              variant={
                                normalizedDeliveryStatus === "enviado"
                                  ? "success"
                                  : normalizedDeliveryStatus === "pendiente"
                                    ? "pending"
                                    : "outline"
                              }
                            >
                              {deliveryStatus}
                            </Badge>
                          );
                        })()}
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const paymentStatus = (order.paymentStatus ?? "Pendiente").trim();
                          const normalizedPaymentStatus = paymentStatus.toLowerCase();

                          return (
                            <Badge
                              className="capitalize"
                              variant={
                                normalizedPaymentStatus === "pagado"
                                  ? "success"
                                  : normalizedPaymentStatus === "cancelado"
                                    ? "destructive"
                                    : "pending"
                              }
                            >
                              {paymentStatus}
                            </Badge>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-right">{formatPrice(order.total)}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-center gap-1 md:flex-nowrap md:whitespace-nowrap">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setReceiptsOrder(order);
                              setPendingReceipts([]);
                            }}
                            className="gap-1.5 text-xs"
                          >
                            <FileText className="size-4" /> Subir comprobantes
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDetailsOrder(order)}
                            className="gap-1.5 text-xs"
                          >
                            <Eye className="size-4" /> Ver
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      {userName
                        ? "No se encontraron compras."
                        : "Inicia sesión para ver tus pedidos."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-col gap-3 pb-0">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => goToOrdersPage(0)}
                disabled={!hasPreviousPage || !canEditOrdersPageSize}
                className="h-9 px-4"
              >
                Principio
              </Button>
              <div className="flex items-center gap-1 rounded-full bg-transparent px-3 py-1 text-sm text-foreground">
                {getVisiblePaginationItems(ordersPage, totalOrdersPages).map((item, index) => {
                  if (item === "ellipsis-left" || item === "ellipsis-right") {
                    return (
                      <span
                        key={`${item}-${index}`}
                        className="px-2 text-muted-foreground"
                        aria-hidden="true"
                      >
                        …
                      </span>
                    );
                  }

                  const pageIndex = item - 1;
                  return (
                    <button
                      key={`orders-page-${item}`}
                      type="button"
                      className={`h-9 min-w-9 rounded-xl border border-input px-3 py-1.5 text-sm outline-none transition-colors focus-visible:outline-none ${pageIndex === ordersPage ? "bg-muted text-foreground" : "bg-transparent text-muted-foreground hover:bg-surface-2"}`}
                      onClick={() => goToOrdersPage(pageIndex)}
                      disabled={!canEditOrdersPageSize}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => goToOrdersPage(totalOrdersPages - 1)}
                disabled={!hasNextPage || !canEditOrdersPageSize}
                className="h-9 px-4"
              >
                Último
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <div className="text-sm text-muted-foreground">Mostrar</div>
              <Input
                type="number"
                min={1}
                max={1000}
                value={ordersPageSizeInput}
                onChange={(e) => setOrdersPageSizeInput(e.target.value)}
                className="h-8 w-20 bg-background/50 text-center text-foreground desktop-no-spinner"
              />
              {(() => {
                const v = Number(ordersPageSizeInput);
                const isValid = Number.isFinite(v) && v >= 1;
                const isChanged =
                  ordersPageSizeInput !== "" && String(Math.floor(v)) !== String(ordersPageSize);

                return (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      if (!canEditOrdersPageSize || !isValid || !isChanged) return;
                      const final = Math.min(1000, Math.floor(v));
                      setOrdersPageSize(final);
                      setOrdersPageSizeInput(String(final));
                      setOrdersPage(0);
                    }}
                    disabled={!canEditOrdersPageSize || !isValid || !isChanged}
                    className="h-8 px-4"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Confirmar
                  </Button>
                );
              })()}
            </div>

            <p className="text-center text-xs text-muted-foreground">
              {paginatedOrders.length} de {filteredOrders.length} compras mostradas
            </p>
          </div>

          <Dialog
            open={detailsOrder !== null}
            onOpenChange={(open) => !open && setDetailsOrder(null)}
          >
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Detalle de la compra</DialogTitle>
                <DialogDescription>
                  Toda la información del pedido {detailsOrder?.id}.
                </DialogDescription>
              </DialogHeader>
              {detailsOrder && (
                <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1 text-sm">
                  <div className="grid gap-3 rounded-xl border border-border/60 bg-surface/50 p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Pedido</p>
                      <p className="font-medium">{detailsOrder.id}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Tienda</p>
                      <p className="font-medium">
                        {detailsStoreSummaries.map((store) => store.displayName).join(" | ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Fecha de compra</p>
                      <p className="font-medium">{formatDate(detailsOrder.date)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-medium">{formatPrice(detailsOrder.total)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Estado de envío</p>
                      <p className="font-medium">
                        {detailsStoreSummaries
                          .map(
                            (store) =>
                              `${store.displayName}: ${detailsOrder.deliveryStatus ?? "Pendiente"}`,
                          )
                          .join(" | ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Estado de pago</p>
                      <p className="font-medium">
                        {detailsStoreSummaries
                          .map(
                            (store) =>
                              `${store.displayName}: ${detailsOrder.paymentStatus ?? "Pendiente"}`,
                          )
                          .join(" | ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Método de pago</p>
                      <p className="font-medium">
                        {detailsStoreSummaries
                          .map((store) =>
                            detailsStoreSummaries.length > 1
                              ? `${store.displayName}: ${store.paymentMethod}`
                              : store.paymentMethod,
                          )
                          .join(" | ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Método de envío</p>
                      <p className="font-medium">
                        {detailsStoreSummaries
                          .map((store) =>
                            detailsStoreSummaries.length > 1
                              ? `${store.displayName}: ${store.shippingMethod}`
                              : store.shippingMethod,
                          )
                          .join(" | ")}
                      </p>
                    </div>
                    {detailsOrder.shippingNumber && (
                      <div>
                        <p className="text-xs text-muted-foreground">Número de envío</p>
                        <p className="font-medium">{detailsOrder.shippingNumber}</p>
                      </div>
                    )}
                    {detailsOrder.deliveryDate && (
                      <div>
                        <p className="text-xs text-muted-foreground">Fecha de entrega</p>
                        <p className="font-medium">{formatDate(detailsOrder.deliveryDate)}</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="mb-2 font-semibold">Productos</h3>
                    <div className="space-y-2">
                      {detailsOrder.items.map((item, index) => {
                        const itemStoreSlug = item.brand ?? detailsOrder.brand;
                        const itemStore = brands[itemStoreSlug as keyof typeof brands];
                        return (
                          <div
                            key={`${item.productId ?? item.name}-${index}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3"
                          >
                            <div className="min-w-0 text-left">
                              <p className="wrap-break-word font-medium">
                                {item.name}
                                {item.variantName ? ` · ${item.variantName}` : ""}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {getStoreDisplayName(itemStoreSlug)}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.quantity} × {formatPrice(item.price)}
                              </p>
                            </div>
                            <p className="shrink-0 text-right font-medium">
                              {formatPrice(item.price * item.quantity)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {detailsOrder.extraInfo && (
                    <div>
                      <h3 className="mb-2 font-semibold">Información adicional</h3>
                      <p className="rounded-lg border border-border/60 p-3 text-muted-foreground">
                        {detailsOrder.extraInfo}
                      </p>
                    </div>
                  )}
                  <div>
                    <h3 className="mb-2 font-semibold">Adjuntos</h3>
                    {detailsOrder.attachments?.length ? (
                      <div className="space-y-2">
                        {detailsOrder.attachments.map((attachment) => (
                          <div
                            key={`${attachment.name}-${attachment.size}`}
                            className="flex min-w-0 items-start gap-3 rounded-xl border border-border/60 p-3"
                          >
                            <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1 break-all whitespace-normal text-sm">
                              {attachment.name}
                            </span>
                            <Button
                              asChild
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="shrink-0 gap-1.5 text-xs"
                            >
                              <a
                                href={attachment.dataUrl}
                                download={attachment.name}
                                aria-label={`Descargar ${attachment.name}`}
                                title="Descargar"
                              >
                                <Download className="size-4" />
                              </a>
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-border/60 p-3 text-muted-foreground">
                        No hay adjuntos.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>

          <Dialog
            open={receiptsOrder !== null}
            onOpenChange={(open) => {
              if (!open) {
                setReceiptsOrder(null);
                setPendingReceipts([]);
              }
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Comprobantes de pago</DialogTitle>
                <DialogDescription>
                  Adjuntá los comprobantes del pedido {receiptsOrder?.id}.
                </DialogDescription>
              </DialogHeader>
              <input
                ref={receiptsInputRef}
                type="file"
                multiple
                accept="image/*,.pdf"
                className="hidden"
                onChange={async (event) => {
                  const files = Array.from(event.target.files ?? []);
                  const receipts = await Promise.all(
                    files.map(
                      (file) =>
                        new Promise<OrderAttachment>((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () =>
                            resolve({
                              name: file.name,
                              type: file.type,
                              size: file.size,
                              dataUrl: String(reader.result ?? ""),
                            });
                          reader.onerror = () => reject(reader.error);
                          reader.readAsDataURL(file);
                        }),
                    ),
                  );
                  setPendingReceipts((current) => [...current, ...receipts]);
                  event.target.value = "";
                }}
              />
              <div className="space-y-2">
                {[...(receiptsOrder?.paymentReceipts ?? []), ...pendingReceipts].length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay comprobantes adjuntos.</p>
                ) : (
                  [...(receiptsOrder?.paymentReceipts ?? []), ...pendingReceipts].map((receipt) => (
                    <div
                      key={`${receipt.name}-${receipt.size}`}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 p-3"
                    >
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 wrap-break-word text-sm">{receipt.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          asChild
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 px-2 text-xs"
                        >
                          <a href={receipt.dataUrl} download={receipt.name}>
                            <Download className="size-4" />
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 px-2 text-xs text-destructive hover:text-destructive"
                          onClick={() => {
                            if (pendingReceipts.some((pending) => pending === receipt)) {
                              setPendingReceipts((current) =>
                                current.filter((pending) => pending !== receipt),
                              );
                            } else if (receiptsOrder) {
                              const updatedOrder = {
                                ...receiptsOrder,
                                paymentReceipts: (receiptsOrder.paymentReceipts ?? []).filter(
                                  (saved) => saved !== receipt,
                                ),
                              };
                              void orderService
                                .update(updatedOrder)
                                .then(async () => {
                                  await queryClient.invalidateQueries({
                                    queryKey: orderQueries.list().queryKey,
                                  });
                                  setReceiptsOrder(updatedOrder);
                                  toast.success("Comprobante eliminado");
                                })
                                .catch(() => toast.error("No se pudo eliminar el comprobante"));
                            }
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    receiptsInputRef.current?.click();
                  }}
                >
                  <FileText className="size-4" /> Adjuntar comprobantes
                </Button>
                <Button
                  type="button"
                  disabled={!receiptsOrder || pendingReceipts.length === 0 || isSavingReceipts}
                  onClick={async () => {
                    if (!receiptsOrder || pendingReceipts.length === 0) return;
                    setIsSavingReceipts(true);
                    const updatedOrder = {
                      ...receiptsOrder,
                      paymentReceipts: [
                        ...(receiptsOrder.paymentReceipts ?? []),
                        ...pendingReceipts,
                      ],
                    };
                    try {
                      await orderService.update(updatedOrder);
                      await queryClient.invalidateQueries({
                        queryKey: orderQueries.list().queryKey,
                      });
                      setReceiptsOrder(updatedOrder);
                      setPendingReceipts([]);
                      toast.success("Comprobantes guardados correctamente");
                    } catch {
                      toast.error("No se pudieron guardar los comprobantes");
                    } finally {
                      setIsSavingReceipts(false);
                    }
                  }}
                >
                  {isSavingReceipts ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" /> Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" /> Guardar
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      );
    }

    if (activeTab === "profile") {
      return userName ? (
        <div className="space-y-6">
          <div className="mb-2">
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Mis datos</p>
            <h1 className="mt-2 text-3xl font-semibold">Perfil</h1>
          </div>

          <div className="mt-4 rounded-2xl p-5">
            <div className="grid max-w-5xl gap-5">
              <div className="grid gap-5 md:grid-cols-3">
                <div className="space-y-2.5">
                  <Label htmlFor="account-name" className="text-sm font-medium text-foreground">
                    Nombre
                  </Label>
                  <Input
                    id="account-name"
                    value={userGivenName}
                    onChange={(e) => setUserGivenName(e.target.value)}
                    placeholder="Nombre"
                    className="h-11 rounded-xl border-border/60 bg-background/40"
                  />
                </div>
                <div className="space-y-2.5">
                  <Label
                    htmlFor="account-last-name"
                    className="text-sm font-medium text-foreground"
                  >
                    Apellido
                  </Label>
                  <Input
                    id="account-last-name"
                    value={userFamilyName}
                    onChange={(e) => setUserFamilyName(e.target.value)}
                    placeholder="Apellido"
                    className="h-11 rounded-xl border-border/60 bg-background/40"
                  />
                </div>
                <div className="space-y-2.5">
                  <Label htmlFor="account-doc" className="text-sm font-medium text-foreground">
                    Documento
                  </Label>
                  <Input
                    id="account-doc"
                    value={userDocument}
                    onChange={(e) => setUserDocument(e.target.value)}
                    placeholder="Ingresá tu documento"
                    className="h-11 rounded-xl border-border/60 bg-background/40"
                  />
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className="space-y-2.5">
                  <Label htmlFor="account-email" className="text-sm font-medium text-foreground">
                    Email
                  </Label>
                  <Input
                    id="account-email"
                    type="email"
                    value={userEmail}
                    disabled
                    className="h-11 rounded-xl border-border/60 bg-muted/50 text-foreground opacity-60"
                  />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Email de acceso, no se puede modificar desde aquí.
                  </p>
                </div>
                <div className="space-y-2.5">
                  <Label htmlFor="account-phone" className="text-sm font-medium text-foreground">
                    Teléfono
                  </Label>
                  <Input
                    id="account-phone"
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    placeholder="Ingresá tu teléfono"
                    className="h-11 rounded-xl border-border/60 bg-background/40"
                  />
                </div>
                <div className="space-y-2.5">
                  <Label
                    htmlFor="account-primary-address"
                    className="text-sm font-medium text-foreground"
                  >
                    Dirección
                  </Label>
                  <Input
                    id="account-primary-address"
                    value={primaryAddressValue}
                    disabled
                    className="h-11 rounded-xl border-border/60 bg-muted/50 text-foreground opacity-80"
                  />
                </div>
              </div>

              <Button
                className={cn(
                  hasProfileChanges && !isSavingProfile
                    ? "w-fit justify-self-start h-9 rounded-md bg-[#3b82f6] px-4 shadow-none hover:bg-[#2563eb]"
                    : "w-fit justify-self-start h-8 rounded-md bg-primary px-4 shadow-none disabled:opacity-50",
                )}
                disabled={isSavingProfile || !hasProfileChanges}
                onClick={async () => {
                  setIsSavingProfile(true);
                  try {
                    const nextEmail = userEmail.trim();
                    const nextName = userGivenName.trim();
                    const nextFamily = userFamilyName.trim();
                    const nextFullName = [nextName, nextFamily].filter(Boolean).join(" ");
                    const success = await updateUserProfile({
                      data: {
                        userId: user?.id || "",
                        email: nextEmail,
                        givenName: nextName,
                        familyName: nextFamily,
                        phone: userPhone,
                        document: userDocument,
                      },
                    });
                    if (success) {
                      savedProfileValues.current = {
                        givenName: nextName,
                        familyName: nextFamily,
                        phone: userPhone,
                        document: userDocument,
                      };
                      setUserName(nextFullName || nextEmail || user?.email || null);
                      await saveKindeUserToTurso({
                        id: user?.id || "",
                        email: nextEmail || user?.email || null,
                        givenName: nextName || null,
                        familyName: nextFamily || null,
                      });
                      toast.success("Perfil actualizado correctamente");
                    } else {
                      toast.error("Error al actualizar el perfil");
                    }
                  } catch (error) {
                    console.error("Error al guardar:", error);
                    toast.error("Error al guardar los cambios");
                  } finally {
                    setIsSavingProfile(false);
                  }
                }}
              >
                {isSavingProfile ? (
                  "Guardando..."
                ) : (
                  <>
                    <Save className="mr-2 size-4 text-current" /> Guardar cambios
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center text-base text-muted-foreground py-10">
          Inicia sesión para ver y editar tu perfil.
        </div>
      );
    }

    if (activeTab === "addresses") {
      return userName ? (
        <div className="space-y-6">
          <div className="mb-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Entregas</p>
              <h1 className="mt-2 text-3xl font-semibold">Direcciones</h1>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {addressesLoading ? (
              <div className="glass-panel col-span-full flex min-h-32 items-center justify-center gap-3 rounded-2xl border border-border/60 text-sm text-muted-foreground">
                <LoaderCircle className="size-5 animate-spin" />
                Cargando direcciones…
              </div>
            ) : (
              addresses.map((address, index) => (
                <div
                  key={`${address.label}-${index}`}
                  className="glass-panel w-full max-w-full rounded-2xl border border-border/60 p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-full max-w-full">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-sky-400 ring-1 ring-sky-400/25">
                            <MapPin className="size-4" />
                          </div>
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {address.label}
                          </h3>
                        </div>
                        {editingIndex !== index && (
                          <Button
                            variant={address.isPrimary ? "secondary" : "outline"}
                            size="sm"
                            className={
                              address.isPrimary
                                ? "h-8 shrink-0 gap-1.5 bg-amber-400 px-3 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.25)] hover:bg-amber-300"
                                : "h-8 shrink-0 gap-1.5 px-3"
                            }
                            onClick={async () => {
                              if (!address.id || !user?.id) return;
                              const success = await setPrimaryUserAddress({
                                data: { userId: user.id, addressId: address.id },
                              });
                              if (success) {
                                setAddresses((current) =>
                                  current.map((item) => ({
                                    ...item,
                                    isPrimary: item.id === address.id,
                                  })),
                                );
                                toast.success("Dirección principal actualizada");
                              } else {
                                toast.error("No se pudo actualizar la dirección principal");
                              }
                            }}
                          >
                            {address.isPrimary ? (
                              <Check className="size-4 text-current" />
                            ) : (
                              <MapPin className="size-4" />
                            )}{" "}
                            {address.isPrimary ? "Principal" : "Marcar principal"}
                          </Button>
                        )}
                      </div>
                      {editingIndex === index ? (
                        <div className="mt-4 grid gap-4">
                          <div className="space-y-2.5">
                            <Label
                              htmlFor={`edit-address-label-${index}`}
                              className="text-sm font-medium"
                            >
                              Etiqueta
                            </Label>
                            <Input
                              id={`edit-address-label-${index}`}
                              value={addressLabel}
                              onChange={(event) => setAddressLabel(event.target.value)}
                              className="h-10 border-border/60"
                            />
                          </div>
                          <div className="hidden gap-3 md:grid">
                            <div className="grid gap-3">
                              {(
                                [
                                  ["Calle", addressStreet, setAddressStreet, false],
                                  ["Altura", addressNumber, setAddressNumber, false],
                                  ["Entre calles", addressValue, setAddressValue, false],
                                  ["Piso", addressFloor, setAddressFloor, false],
                                  ["Depto", addressApartment, setAddressApartment, false],
                                ] as const
                              ).map(([label, value, setter, synced]) => (
                                <label
                                  key={String(label)}
                                  className="space-y-2 text-sm font-medium"
                                >
                                  <span>{label}</span>
                                  <Input
                                    value={String(value)}
                                    onChange={(event) =>
                                      (setter as (next: string) => void)(event.target.value)
                                    }
                                    readOnly={Boolean(synced)}
                                    className={
                                      synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"
                                    }
                                  />
                                </label>
                              ))}
                            </div>

                            <div className="grid gap-3">
                              {(
                                [
                                  ["Código Postal", addressPostalCode, setAddressPostalCode, false],
                                  ["Ciudad", addressCity, setAddressCity, false],
                                  ["Provincia", addressProvince, setAddressProvince, false],
                                  ["Referencias", addressReferences, setAddressReferences, false],
                                ] as const
                              ).map(([label, value, setter, synced]) => (
                                <label
                                  key={String(label)}
                                  className="space-y-2 text-sm font-medium"
                                >
                                  <span>{label}</span>
                                  <Input
                                    value={String(value)}
                                    onChange={(event) =>
                                      (setter as (next: string) => void)(event.target.value)
                                    }
                                    readOnly={Boolean(synced)}
                                    className={
                                      synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"
                                    }
                                    placeholder={
                                      label === "Referencias"
                                        ? "Referencias del domicilio."
                                        : undefined
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                            <div className="grid grid-cols-2 gap-3 md:hidden">
                              {(
                                [
                                  ["Depto", addressApartment, setAddressApartment, false],
                                  ["Código Postal", addressPostalCode, setAddressPostalCode, false],
                                  ["Ciudad", addressCity, setAddressCity, false],
                                  ["Provincia", addressProvince, setAddressProvince, false],
                                ] as const
                              ).map(([label, value, setter, synced]) => (
                                <label
                                  key={String(label)}
                                  className="space-y-2 text-sm font-medium"
                                >
                                  <span>{label}</span>
                                  <Input
                                    value={String(value)}
                                    onChange={(event) =>
                                      (setter as (next: string) => void)(event.target.value)
                                    }
                                    readOnly={Boolean(synced)}
                                    className={
                                      synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3 pt-1">
                            <Button
                              size="sm"
                              disabled={isSavingAddress}
                              className="h-9 px-4 bg-[#39a9de] text-[#111827] hover:bg-[#2f9ed3]"
                              onClick={async () => {
                                if (
                                  !addressLabel.trim() ||
                                  !addressStreet.trim() ||
                                  !addressNumber.trim() ||
                                  !addressValue.trim() ||
                                  !addressCity.trim() ||
                                  !addressProvince.trim() ||
                                  !addressPostalCode.trim()
                                ) {
                                  toast.error(
                                    "Completá etiqueta, calle, altura, entre calles, ciudad, provincia y código postal",
                                  );
                                  return;
                                }
                                setIsSavingAddress(true);
                                const addressToUpdate = addresses[index];
                                if (!addressToUpdate?.id || !user?.id) {
                                  setAddresses((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            label: addressLabel.trim(),
                                            value: addressValue.trim(),
                                            references: addressReferences.trim(),
                                            city: addressCity,
                                            street: addressStreet,
                                            streetNumber: addressNumber,
                                            floor: addressFloor,
                                            apartment: addressApartment,
                                            province: addressProvince,
                                            postalCode: addressPostalCode,
                                          }
                                        : item,
                                    ),
                                  );
                                  setEditingIndex(null);
                                  setAddressLabel("");
                                  setAddressValue("");
                                  setAddressReferences("");
                                  setIsSavingAddress(false);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                  return;
                                }

                                const success = await updateUserAddress({
                                  data: {
                                    userId: user.id,
                                    addressId: addressToUpdate.id,
                                    label: addressLabel.trim(),
                                    value: addressValue.trim(),
                                    references: addressReferences.trim(),
                                    city: addressCity,
                                    street: addressStreet,
                                    streetNumber: addressNumber,
                                    floor: addressFloor,
                                    apartment: addressApartment,
                                    province: addressProvince,
                                    postalCode: addressPostalCode,
                                  },
                                });

                                if (success) {
                                  setAddresses((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            label: addressLabel.trim(),
                                            value: addressValue.trim(),
                                            references: addressReferences.trim(),
                                            city: addressCity,
                                            street: addressStreet,
                                            streetNumber: addressNumber,
                                            floor: addressFloor,
                                            apartment: addressApartment,
                                            province: addressProvince,
                                            postalCode: addressPostalCode,
                                          }
                                        : item,
                                    ),
                                  );
                                  toast.success("Dirección actualizada");
                                } else {
                                  toast.error("Error al actualizar la dirección");
                                }

                                setEditingIndex(null);
                                setAddressLabel("");
                                setAddressValue("");
                                setAddressReferences("");
                                setIsSavingAddress(false);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              <Save className="mr-2 size-4 text-current" />
                              {isSavingAddress ? "Guardando…" : "Guardar"}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-9 px-4"
                              onClick={() => {
                                setEditingIndex(null);
                                setAddressLabel("");
                                setAddressValue("");
                                setAddressReferences("");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              ✕ Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="mt-3 text-sm text-muted-foreground">
                            {[address.street, address.streetNumber].filter(Boolean).join(" ") ||
                              address.value}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-3">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 px-3"
                              onClick={() => {
                                setEditingIndex(index);
                                setAddressLabel(address.label);
                                setAddressValue(address.value);
                                setAddressReferences(address.references ?? "");
                                setAddressStreet(address.street ?? "");
                                setAddressNumber(address.streetNumber ?? "");
                                setAddressFloor(address.floor ?? "");
                                setAddressApartment(address.apartment ?? "");
                                setAddressCity(address.city ?? "");
                                setAddressProvince(address.province ?? "");
                                setAddressPostalCode(address.postalCode ?? "");
                                setShowAddForm(false);
                              }}
                            >
                              <Pencil className="size-4" /> Editar
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-8 gap-1.5 px-3"
                              onClick={() => {
                                setDeleteIndex(index);
                                setDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="size-4" /> Borrar
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <Button
            size="sm"
            className="mt-1 h-9 gap-2 self-start rounded-md bg-[#3b82f6] px-4 text-[#111827] shadow-none hover:bg-[#2563eb]"
            onClick={() => {
              setShowAddForm((current) => {
                const nextValue = !current;
                if (nextValue) {
                  requestAnimationFrame(() => {
                    addAddressFormRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  });
                }
                return nextValue;
              });
              setEditingIndex(null);
              setAddressLabel("");
              setAddressValue("");
              setAddressReferences("");
              setAddressStreet("");
              setAddressNumber("");
              setAddressFloor("");
              setAddressApartment("");
              setAddressCity("");
              setAddressProvince("");
              setAddressPostalCode("");
            }}
          >
            <Plus className="size-4" /> Nueva dirección
          </Button>

          {showAddForm && (
            <div
              ref={addAddressFormRef}
              className="mb-6 scroll-mt-20 rounded-2xl p-5 md:scroll-mt-0"
            >
              <div className="mt-2 grid gap-5 sm:grid-cols-2">
                <div className="space-y-3">
                  <Label htmlFor="new-address-label" className="text-sm font-medium">
                    Etiqueta
                  </Label>
                  <Input
                    id="new-address-label"
                    value={addressLabel}
                    onChange={(event) => setAddressLabel(event.target.value)}
                    placeholder="Casa, Oficina, etc."
                    className="h-11 rounded-xl border-border/60 bg-background/40"
                  />
                </div>
              </div>

              <div className="mt-5 hidden gap-3 md:grid">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2.2fr_1fr_2.2fr_1fr_1fr]">
                  {(
                    [
                      ["Calle", addressStreet, setAddressStreet, false],
                      ["Altura", addressNumber, setAddressNumber, false],
                      ["Entre calles", addressValue, setAddressValue, false],
                      ["Piso", addressFloor, setAddressFloor, false],
                      ["Depto", addressApartment, setAddressApartment, false],
                    ] as const
                  ).map(([label, value, setter, synced]) => (
                    <label key={String(label)} className="space-y-2 text-sm font-medium">
                      <span>{label}</span>
                      <Input
                        value={String(value)}
                        onChange={(event) => (setter as (next: string) => void)(event.target.value)}
                        readOnly={Boolean(synced)}
                        className={synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"}
                      />
                    </label>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_2fr_2fr_3fr]">
                  {(
                    [
                      ["Código Postal", addressPostalCode, setAddressPostalCode, false],
                      ["Ciudad", addressCity, setAddressCity, false],
                      ["Provincia", addressProvince, setAddressProvince, false],
                      ["Referencias", addressReferences, setAddressReferences, false],
                    ] as const
                  ).map(([label, value, setter, synced]) => (
                    <label key={String(label)} className="space-y-2 text-sm font-medium">
                      <span>{label}</span>
                      <Input
                        value={String(value)}
                        onChange={(event) => (setter as (next: string) => void)(event.target.value)}
                        readOnly={Boolean(synced)}
                        className={synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"}
                        placeholder={
                          label === "Referencias" ? "Referencias del domicilio." : undefined
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 md:hidden">
                  {(
                    [
                      ["Depto", addressApartment, setAddressApartment, false],
                      ["Código Postal", addressPostalCode, setAddressPostalCode, false],
                      ["Ciudad", addressCity, setAddressCity, false],
                      ["Provincia", addressProvince, setAddressProvince, false],
                    ] as const
                  ).map(([label, value, setter, synced]) => (
                    <label key={String(label)} className="space-y-2 text-sm font-medium">
                      <span>{label}</span>
                      <Input
                        value={String(value)}
                        onChange={(event) => (setter as (next: string) => void)(event.target.value)}
                        readOnly={Boolean(synced)}
                        className={synced ? "h-10 bg-muted/40" : "h-10 bg-background/40"}
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  size="sm"
                  disabled={isSavingAddress}
                  className="h-9 rounded-md bg-[#3b82f6] px-4 text-[#111827] shadow-none hover:bg-[#2563eb]"
                  onClick={async () => {
                    const missingFields: string[] = [];
                    if (!addressLabel.trim()) missingFields.push("Etiqueta");
                    if (!addressStreet.trim()) missingFields.push("Calle");
                    if (!addressNumber.trim()) missingFields.push("Altura");
                    if (!addressValue.trim()) missingFields.push("Entre calles");
                    if (!addressCity.trim()) missingFields.push("Ciudad");
                    if (!addressProvince.trim()) missingFields.push("Provincia");
                    if (!addressPostalCode.trim()) missingFields.push("Código Postal");

                    if (missingFields.length > 0) {
                      toast.error(`Falta completar: ${missingFields.join(", ")}`);
                      return;
                    }
                    if (!user?.id) {
                      toast.error("Error: usuario no identificado");
                      return;
                    }
                    setIsSavingAddress(true);
                    try {
                      const result = await saveUserAddress({
                        data: {
                          userId: user.id,
                          label: addressLabel.trim(),
                          value: addressValue.trim(),
                          references: addressReferences.trim(),
                          city: addressCity,
                          street: addressStreet,
                          streetNumber: addressNumber,
                          floor: addressFloor,
                          apartment: addressApartment,
                          province: addressProvince,
                          postalCode: addressPostalCode,
                          isPrimary:
                            addresses.length === 0 ||
                            !addresses.some((address) => address.isPrimary),
                        },
                      });
                      if (result && result.id) {
                        setAddresses((current) => [
                          ...current,
                          {
                            id: result.id,
                            label: result.label,
                            value: result.value,
                            references: addressReferences.trim(),
                            ...(result.city ? { city: result.city } : {}),
                            street: addressStreet,
                            streetNumber: addressNumber,
                            floor: addressFloor,
                            apartment: addressApartment,
                            province: addressProvince,
                            postalCode: addressPostalCode,
                            isPrimary: result.isPrimary ?? false,
                          },
                        ]);
                        setAddressLabel("");
                        setAddressValue("");
                        setAddressReferences("");
                        setAddressStreet("");
                        setAddressNumber("");
                        setAddressFloor("");
                        setAddressApartment("");
                        setAddressCity("");
                        setAddressProvince("");
                        setAddressPostalCode("");
                        setShowAddForm(false);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                        toast.success("Dirección guardada correctamente");
                      } else {
                        toast.error("Error al guardar la dirección");
                      }
                    } catch (error) {
                      console.error("Error guardando dirección:", error);
                      toast.error("Error al guardar la dirección");
                    } finally {
                      setIsSavingAddress(false);
                    }
                  }}
                >
                  <Save className="mr-2 size-4 text-current" />
                  {isSavingAddress ? "Guardando…" : "Guardar"}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-9 rounded-md px-4"
                  onClick={() => {
                    setShowAddForm(false);
                    setAddressLabel("");
                    setAddressValue("");
                    setAddressReferences("");
                    setAddressStreet("");
                    setAddressNumber("");
                    setAddressFloor("");
                    setAddressApartment("");
                    setAddressCity("");
                    setAddressProvince("");
                    setAddressPostalCode("");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  ✕ Cancelar
                </Button>
              </div>
            </div>
          )}
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="¿Borrar dirección?"
            description="Esta acción eliminará la dirección seleccionada."
            confirmLabel="Borrar"
            cancelLabel="Cancelar"
            onConfirm={async () => {
              if (deleteIndex === null) return;
              const addressToDelete = addresses[deleteIndex];
              if (addressToDelete?.id) {
                await deleteUserAddress({ data: { addressId: addressToDelete.id } });
              }
              const remainingAddresses = addresses.filter(
                (_, itemIndex) => itemIndex !== deleteIndex,
              );
              const replacementPrimary = remainingAddresses[0];
              if (addressToDelete?.isPrimary && replacementPrimary?.id && user?.id) {
                await setPrimaryUserAddress({
                  data: { userId: user.id, addressId: replacementPrimary.id },
                });
              }
              setAddresses(
                remainingAddresses.map((address, itemIndex) => ({
                  ...address,
                  isPrimary: addressToDelete?.isPrimary
                    ? itemIndex === 0 && Boolean(replacementPrimary?.id)
                    : Boolean(address.isPrimary),
                })),
              );
              setDeleteIndex(null);
            }}
          />
        </div>
      ) : (
        <div className="text-center text-base text-muted-foreground py-10">
          Inicia sesión para ver y administrar tus direcciones.
        </div>
      );
    }

    if (activeTab === "favorites") {
      return userName ? (
        <div className="space-y-6">
          <div className="mb-2">
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
              Productos guardados
            </p>
            <h1 className="mt-2 text-3xl font-semibold">Favoritos</h1>
          </div>

          {favoritesLoading || productsLoading ? (
            <LoadingState label="Cargando favoritos..." />
          ) : favoriteProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {favoriteProducts.map((product, index) => {
                const parentId = product.parentId ?? product.id.split("::")[0]!;
                const cardImage = favoriteImages[parentId];
                const favoriteProduct = cardImage
                  ? {
                      ...product,
                      image: cardImage.image,
                      images: [
                        cardImage.image,
                        ...(cardImage.fallbackImage ? [cardImage.fallbackImage] : []),
                      ],
                    }
                  : product;
                return (
                  <ProductCard
                    key={product.id}
                    product={favoriteProduct}
                    index={index}
                    onFavoriteChange={(isFavorite) => {
                      if (!isFavorite) {
                        setFavoriteIds((current) =>
                          current.filter((productId) => productId !== product.id),
                        );
                      }
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="glass-panel flex flex-col items-center gap-3 rounded-2xl p-12 text-center">
              <Heart className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Todavía no guardaste favoritos. Explorá los sectores y guardá lo que te guste.
              </p>
              <Button
                asChild
                size="lg"
                className="h-9 gap-2 rounded-md bg-[#3b82f6] px-4 text-[#111827] shadow-none hover:bg-[#2563eb]"
              >
                <Link to="/productos">
                  <Package className="size-4" /> Explorar productos
                </Link>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center text-base text-muted-foreground py-10">
          Inicia sesión para ver tus favoritos.
        </div>
      );
    }

    return null;
  };

  if (isLoggingOut) {
    return (
      <div className="theme-webdesign flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="text-center">
          <div className="mx-auto mb-4 size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-lg font-semibold">Cerrando sesión</p>
          <p className="mt-1 text-sm text-muted-foreground">Volviendo al inicio...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-webdesign min-h-screen bg-background text-foreground">
      <div className="relative flex min-h-screen">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 hidden border-r border-border/60 bg-background/50 transition-[width] duration-200 lg:block",
            sidebarCollapsed ? "w-20" : "w-64",
          )}
        >
          <div
            className={cn("flex h-screen flex-col p-5", sidebarCollapsed && "items-center px-3")}
          >
            <div
              className={cn(
                "mb-4 mt-2 flex w-full items-center",
                sidebarCollapsed ? "justify-center" : "justify-between gap-2",
              )}
            >
              <div
                className="inline-flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
                title={accountDisplayName}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold uppercase text-white",
                    isAdminUser ? "bg-amber-600" : "bg-green-600",
                  )}
                >
                  {getUserInitials()}
                </span>
                {!sidebarCollapsed && (
                  <span className="truncate font-medium text-foreground">{accountDisplayName}</span>
                )}
              </div>
              {!sidebarCollapsed && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarCollapsed(true)}
                  title="Minimizar menú"
                >
                  <PanelLeftClose className="size-4" />
                </Button>
              )}
            </div>

            {sidebarCollapsed && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed(false)}
                title="Expandir menú"
                className="mb-2"
              >
                <PanelLeftOpen className="size-4" />
              </Button>
            )}
            <nav className="mt-3 w-full space-y-1">
              {accountNavItems.map(({ key, label, icon: Icon, route, exact }) => {
                const isActive = exact
                  ? location.pathname === route
                  : location.pathname.startsWith(route);
                return (
                  <Link
                    to={route}
                    key={key}
                    title={sidebarCollapsed ? label : undefined}
                    className={cn(
                      "group relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-transparent px-3 py-2.5 text-left text-sm transition-all duration-300 ease-out before:absolute before:inset-0 before:rounded-xl before:bg-linear-to-r before:from-white/10 before:via-white/5 before:to-transparent before:opacity-0 before:transition-all before:duration-300 before:content-[''] hover:-translate-y-0.5 hover:border-white/10 hover:bg-white/5 hover:shadow-[0_12px_24px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.08)] hover:text-foreground hover:before:opacity-100",
                      sidebarCollapsed && "justify-center px-2",
                      isActive
                        ? "border-white/10 bg-surface-2 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-muted-foreground",
                    )}
                  >
                    <Icon className="relative z-10 size-4 shrink-0" />
                    {!sidebarCollapsed && <span className="relative z-10">{label}</span>}
                  </Link>
                );
              })}
              <Link
                to="/productos"
                preload="intent"
                onClick={() => setMobileMenuOpen(false)}
                title={sidebarCollapsed ? "Comprar productos" : undefined}
                className={cn(
                  "group relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-transparent px-3 py-2.5 text-left text-sm text-muted-foreground transition-all duration-300 ease-out before:absolute before:inset-0 before:rounded-xl before:bg-linear-to-r before:from-white/10 before:via-white/5 before:to-transparent before:opacity-0 before:transition-all before:duration-300 before:content-[''] hover:-translate-y-0.5 hover:border-white/10 hover:bg-white/5 hover:shadow-[0_12px_24px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.08)] hover:text-foreground hover:before:opacity-100",
                  sidebarCollapsed && "justify-center px-2",
                )}
              >
                <ShoppingBag className="relative z-10 size-4 shrink-0" />
                {!sidebarCollapsed && <span className="relative z-10">Comprar productos</span>}
              </Link>
              <Link
                to="/carrito"
                title={sidebarCollapsed ? "Mi carrito" : undefined}
                className={cn(
                  "group relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-transparent px-3 py-2.5 text-left text-sm text-muted-foreground transition-all duration-300 ease-out before:absolute before:inset-0 before:rounded-xl before:bg-linear-to-r before:from-white/10 before:via-white/5 before:to-transparent before:opacity-0 before:transition-all before:duration-300 before:content-[''] hover:-translate-y-0.5 hover:border-white/10 hover:bg-white/5 hover:shadow-[0_12px_24px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.08)] hover:text-foreground hover:before:opacity-100",
                  sidebarCollapsed && "justify-center px-2",
                )}
              >
                <ShoppingCart className="relative z-10 size-4 shrink-0" />
                {!sidebarCollapsed && <span className="relative z-10">Mi carrito</span>}
              </Link>
            </nav>

            <div className={cn("mt-auto flex gap-2", sidebarCollapsed && "justify-center")}>
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "text-red-600 hover:border-red-500 hover:bg-red-500/10 hover:text-red-600",
                    sidebarCollapsed && "size-9 px-0",
                  )}
                  title={sidebarCollapsed ? "Cerrar sesión" : undefined}
                  onClick={() => setLogoutOpen(true)}
                >
                  <LogOut className="size-4" />
                  {!sidebarCollapsed && "Cerrar sesión"}
                </Button>
              </>
            </div>
          </div>
        </aside>

        <main className={cn("min-w-0 flex-1", sidebarCollapsed ? "lg:pl-20" : "lg:pl-64")}>
          <header
            className={cn(
              "sticky top-0 z-30 flex items-center justify-between border-b border-border/60 bg-background/80 px-4 py-3 backdrop-blur-xl transition-transform duration-200 lg:hidden",
              isMobileNavHidden && "-translate-y-full",
            )}
          >
            <div className="inline-flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold uppercase text-white",
                  isAdminUser ? "bg-amber-600" : "bg-green-600",
                )}
              >
                {getUserInitials()}
              </span>
              <span className="truncate font-medium text-foreground">{accountDisplayName}</span>
            </div>
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="gap-2">
                  <Menu className="size-4" />
                  Menú
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[min(86vw,20rem)] p-5">
                <SheetHeader className="mb-6 text-left">
                  <SheetTitle className="flex items-center gap-3">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold uppercase text-white",
                        isAdminUser ? "bg-amber-600" : "bg-green-600",
                      )}
                    >
                      {getUserInitials()}
                    </span>
                    <span className="truncate">{accountDisplayName}</span>
                  </SheetTitle>
                </SheetHeader>
                <nav className="space-y-1">
                  {accountNavItems.map(({ key, label, icon: Icon, route, exact }) => {
                    const isActive = exact
                      ? location.pathname === route
                      : location.pathname.startsWith(route);
                    return (
                      <Link
                        to={route}
                        key={key}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                          isActive
                            ? "bg-surface-2 text-foreground"
                            : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        {label}
                      </Link>
                    );
                  })}
                  <Link
                    to="/productos"
                    preload="intent"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    <ShoppingBag className="size-4 shrink-0" />
                    Comprar productos
                  </Link>
                  <Link
                    to="/carrito"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    <ShoppingCart className="size-4 shrink-0" />
                    Mi carrito
                  </Link>
                </nav>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-6 gap-2 text-red-600 hover:bg-red-500/10 hover:text-red-600"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLogoutOpen(true);
                  }}
                >
                  <LogOut className="size-4" />
                  Cerrar sesión
                </Button>
              </SheetContent>
            </Sheet>
          </header>
          <div
            className={cn(
              "mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6",
              activeTab === "orders" ? "pb-4" : "pb-10",
            )}
          >
            <div className={cn(activeTab !== "orders" && "min-h-[calc(100vh-8rem)]")}>
              {renderAccountContent()}
            </div>
          </div>
          <BrandFooter brand={webDesignConfig} section="account" />
        </main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="¿Cerrar sesión?"
        description="¿Estás seguro de que deseas cerrar sesión?"
        confirmLabel="Sí, cerrar sesión"
        cancelLabel="No"
        onConfirm={handleLogout}
      />
    </div>
  );
}
