import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { toast } from "sonner";
import type { BrandSlug } from "@/config/brands";
import type { Product } from "@/data/products";
import { CartContext, type CartContextValue } from "@/store/cart-context";
import {
  loadGuestCart,
  loadUserCart,
  saveGuestCart,
  saveUserCart,
  releaseCartStockReservations,
  type CartItem as PersistedCartItem,
} from "@/server/persistence";
import { useStockReservations } from "@/hooks/use-stock-reservations";

export type CartItem = PersistedCartItem & {
  id: string;
  slug: string;
  brand: BrandSlug;
};

type CartState = { items: CartItem[]; hydrated: boolean; remoteHydrated: boolean };

type CartAction =
  | { type: "hydrate"; items: CartItem[]; remote?: boolean }
  | { type: "add"; item: CartItem }
  | { type: "remove"; id: string }
  | { type: "removeMany"; ids: string[] }
  | { type: "quantity"; id: string; quantity: number }
  | { type: "clear" }
  | { type: "clearBrand"; brand: BrandSlug };

function getGuestSessionId() {
  const match = document.cookie.match(/(?:^|; )lrg_guest_session=([^;]+)/);
  if (match?.[1]) return decodeURIComponent(match[1]);
  const sessionId = crypto.randomUUID();
  document.cookie = `lrg_guest_session=${encodeURIComponent(sessionId)}; Max-Age=2592000; Path=/; SameSite=Lax`;
  return sessionId;
}

function reducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "hydrate":
      return {
        items: action.items,
        hydrated: true,
        remoteHydrated: action.remote ?? state.remoteHydrated,
      };
    case "add": {
      const existing = state.items.find((item) => item.id === action.item.id);
      if (existing) {
        return {
          ...state,
          items: state.items.map((item) =>
            item.id === action.item.id
              ? {
                  ...item,
                  quantity: item.stockUnlimited
                    ? item.quantity + action.item.quantity
                    : Math.min(item.quantity + action.item.quantity, item.stock),
                }
              : item,
          ),
        };
      }
      return { ...state, items: [...state.items, action.item] };
    }
    case "remove":
      return { ...state, items: state.items.filter((item) => item.id !== action.id) };
    case "removeMany": {
      const ids = new Set(action.ids);
      return { ...state, items: state.items.filter((item) => !ids.has(item.id)) };
    }
    case "quantity":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id
            ? {
                ...item,
                quantity: item.stockUnlimited
                  ? Math.max(1, action.quantity)
                  : Math.max(1, Math.min(action.quantity, item.stock)),
              }
            : item,
        ),
      };
    case "clear":
      return { ...state, items: [] };
    case "clearBrand":
      return { ...state, items: state.items.filter((item) => item.brand !== action.brand) };
    default:
      return state;
  }
}

export function CartProvider({
  children,
  user,
  isAuthenticated = false,
  isLoading = false,
}: {
  children: React.ReactNode;
  user?: { id: string; email?: string } | null;
  isAuthenticated?: boolean;
  isLoading?: boolean;
}) {
  const [state, dispatch] = useReducer(reducer, {
    items: [],
    hydrated: false,
    remoteHydrated: false,
  });
  const [guestSessionId, setGuestSessionId] = useState<string | null>(null);
  const reservationOwnerId =
    isAuthenticated && user?.id
      ? `user:${user.id}`
      : guestSessionId
        ? `guest:${guestSessionId}`
        : null;

  const removeExpiredReservationItems = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      dispatch({ type: "removeMany", ids });
      if (reservationOwnerId) {
        void releaseCartStockReservations({
          data: { ownerId: reservationOwnerId, inventoryKeys: ids },
        });
      }
      toast.info("Sacando producto...", {
        description: "Se venció la prioridad de compra y retiramos el producto del carrito.",
      });
    },
    [reservationOwnerId],
  );

  const stockReservations = useStockReservations({
    items: state.items,
    hydrated: state.hydrated && state.remoteHydrated,
    ownerId: reservationOwnerId,
    onExpired: removeExpiredReservationItems,
  });

  useEffect(() => {
    if (isLoading) return;
    const sessionId = !isAuthenticated ? getGuestSessionId() : null;
    setGuestSessionId(sessionId);
    const request =
      isAuthenticated && user?.id
        ? loadUserCart({
            data: user.email ? { id: user.id, email: user.email } : { id: user.id },
          })
        : loadGuestCart({ data: { sessionId: sessionId ?? "" } });
    request
      .then((items) => dispatch({ type: "hydrate", items: items ?? [], remote: true }))
      .catch(() => {
        dispatch({ type: "hydrate", items: [], remote: true });
      });
  }, [isAuthenticated, isLoading, user?.email, user?.id]);

  useEffect(() => {
    if (!state.hydrated || !state.remoteHydrated) return;
    if (isAuthenticated && user?.id) {
      void saveUserCart({
        data: user.email
          ? { id: user.id, email: user.email, items: state.items }
          : { id: user.id, items: state.items },
      });
    } else if (!isAuthenticated) {
      void saveGuestCart({ data: { sessionId: getGuestSessionId(), items: state.items } });
    }
  }, [isAuthenticated, state.hydrated, state.items, state.remoteHydrated, user?.email, user?.id]);

  const addProduct = useCallback(
    (product: Product, quantity = 1) => {
      if (!product.stockUnlimited && product.stock <= 0) {
        toast.error("Sin stock disponible", {
          description: `${product.name} no está disponible por el momento.`,
        });
        return;
      }
      const existing = state.items.find((i) => i.id === product.id);
      if (existing) {
        if (!product.stockUnlimited && existing.quantity >= product.stock) {
          toast.error("No hay más stock disponible", {
            description: `${product.name} alcanzó su límite de stock.`,
          });
          return;
        }
        const canAdd = product.stockUnlimited
          ? quantity
          : Math.min(quantity, product.stock - existing.quantity);
        if (canAdd <= 0) {
          toast.error("No hay más stock disponible", {
            description: `${product.name} alcanzó su límite de stock.`,
          });
          return;
        }
        dispatch({
          type: "add",
          item: {
            id: product.id,
            slug: product.slug,
            brand: product.brand,
            name: product.name,
            category: product.category,
            subcategory: product.subcategory,
            variantName: product.variantName,
            cardCommission: product.cardCommission,
            image: product.image,
            price: product.price,
            priceCurrency: product.priceCurrency ?? "ARS",
            gastos: product.gastos ?? 0,
            gastosCurrency: product.gastosCurrency ?? "ARS",
            usdRate: product.usdRate,
            quantity: canAdd,
            stock: product.stock,
            stockUnlimited: product.stockUnlimited,
          },
        });
        if (canAdd < quantity) {
          toast.warning("Se agregó parte del pedido: se alcanzó el límite de stock", {
            description: product.name,
          });
        } else {
          toast.success("Agregado al carrito", { description: product.name });
        }
        return;
      }

      const toAdd = product.stockUnlimited ? quantity : Math.min(quantity, product.stock);
      dispatch({
        type: "add",
        item: {
          id: product.id,
          slug: product.slug,
          brand: product.brand,
          name: product.name,
          category: product.category,
          subcategory: product.subcategory,
          variantName: product.variantName,
          cardCommission: product.cardCommission,
          image: product.image,
          price: product.price,
          priceCurrency: product.priceCurrency ?? "ARS",
          gastos: product.gastos ?? 0,
          gastosCurrency: product.gastosCurrency ?? "ARS",
          usdRate: product.usdRate,
          quantity: toAdd,
          stock: product.stock,
          stockUnlimited: product.stockUnlimited,
        },
      });
      if (toAdd < quantity) {
        toast.warning("Se agregó parte del pedido: se alcanzó el límite de stock", {
          description: product.name,
        });
      } else {
        toast.success("Agregado al carrito", { description: product.name });
      }
    },
    [state.items],
  );

  const removeItem = useCallback(
    (id: string) => {
      dispatch({ type: "remove", id });
      if (reservationOwnerId) {
        void releaseCartStockReservations({
          data: { ownerId: reservationOwnerId, inventoryKeys: [id] },
        });
      }
      toast.success("Producto eliminado del carrito");
    },
    [reservationOwnerId],
  );

  const setQuantity = useCallback(
    (id: string, quantity: number) => {
      dispatch({ type: "quantity", id, quantity });
    },
    [],
  );

  const clear = useCallback(
    () => {
      dispatch({ type: "clear" });
      if (reservationOwnerId) {
        void releaseCartStockReservations({ data: { ownerId: reservationOwnerId } });
      }
    },
    [reservationOwnerId],
  );

  const clearBrand = useCallback(
    (brand: BrandSlug) => {
      dispatch({ type: "clearBrand", brand });
      if (reservationOwnerId) {
        void releaseCartStockReservations({
          data: {
            ownerId: reservationOwnerId,
            inventoryKeys: state.items
              .filter((item) => item.brand === brand)
              .map((item) => item.id),
          },
        });
      }
    },
    [reservationOwnerId, state.items],
  );

  const value = useMemo<CartContextValue>(() => {
    const count = state.items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = state.items.reduce((total, item) => total + item.price * item.quantity, 0);
    return {
      items: state.items,
      hydrated: state.hydrated,
      reservationOwnerId,
      stockReservationStatuses: stockReservations.statuses,
      stockReservationNow: stockReservations.now,
      stockReservationsLoading: stockReservations.isLoading,
      stockReservationsUpdatingPriority: stockReservations.isUpdatingPriority,
      canProceedToCheckout: stockReservations.canProceed,
      count,
      subtotal,
      addProduct,
      removeItem,
      setQuantity,
      clear,
      clearBrand,
      itemsByBrand: (brand) => state.items.filter((item) => item.brand === brand),
      brandSubtotal: (brand) =>
        state.items
          .filter((item) => item.brand === brand)
          .reduce((total, item) => total + item.price * item.quantity, 0),
    };
  }, [
    state.items,
    state.hydrated,
    reservationOwnerId,
    stockReservations,
    addProduct,
    removeItem,
    setQuantity,
    clear,
    clearBrand,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
