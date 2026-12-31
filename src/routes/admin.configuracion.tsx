import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type ReactElement } from "react";
import {
  ArrowUpRight,
  BadgePercent,
  Barcode,
  Check,
  CreditCard,
  Landmark,
  Package,
  Pencil,
  Settings,
  Store,
  Tag,
  Tags,
  Trash2,
  Truck,
  X,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  BrandPaymentMethod,
  applyAdminSettings,
  type BrandDiscount,
  type BrandSku,
  type BrandSubcategory,
  brandList,
  getBrand,
  refreshBrandData,
  setBrandCategories,
  setBrandPaymentMethods,
  setBrandShippingConfig,
  setBrandDiscounts,
  setBrandProductSkus,
  type BrandSlug,
} from "@/config/brands";
import { cn } from "@/lib/utils";
import { loadAdminSettings, saveAdminSetting } from "@/server/persistence";

export const Route = createFileRoute("/admin/configuracion")({
  head: () => ({
    meta: [
      { title: "Administrador" },
      { name: "description", content: "Ajustes generales del admin: categorías, envíos y más." },
      { property: "og:title", content: "Administrador" },
      {
        property: "og:description",
        content: "Administrá categorías, envíos y ajustes del negocio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminConfiguration,
});

function AdminConfiguration() {
  const queryClient = useQueryClient();
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(300);
  const [pendingFreeShippingThreshold, setPendingFreeShippingThreshold] = useState("");
  const [freeShippingConfirmationStatus, setFreeShippingConfirmationStatus] = useState<
    "confirmed" | "unchanged" | null
  >(null);
  const [freeShippingConfirmed, setFreeShippingConfirmed] = useState(false);
  const [applyFreeShippingToAll, setApplyFreeShippingToAll] = useState(false);
  const [applyShippingMethodsToAll, setApplyShippingMethodsToAll] = useState(false);
  const [applyPaymentMethodsToAll, setApplyPaymentMethodsToAll] = useState(false);
  const [newShippingMethod, setNewShippingMethod] = useState("");
  const [shippingMethods, setShippingMethods] = useState<BrandPaymentMethod[]>([]);
  const [editingMethodId, setEditingMethodId] = useState<string | null>(null);
  const [editingMethodName, setEditingMethodName] = useState("");
  const [newPaymentMethod, setNewPaymentMethod] = useState("");
  const [bankCbu, setBankCbu] = useState("");
  const [bankCbus, setBankCbus] = useState<Partial<Record<BrandSlug, string>>>({});
  const [applyBankCbuToAll, setApplyBankCbuToAll] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<BrandPaymentMethod[]>([]);
  const [editingPaymentMethodId, setEditingPaymentMethodId] = useState<string | null>(null);
  const [editingPaymentMethodName, setEditingPaymentMethodName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [subcategoryDialogCategoryId, setSubcategoryDialogCategoryId] = useState<string | null>(
    null,
  );
  type CategoryEntry = {
    id: string;
    name: string;
    description: string;
    subcategories?: BrandSubcategory[];
    enabled: boolean;
  };
  const [newSubcategoryParentSlugs, setNewSubcategoryParentSlugs] = useState<string[]>([]);
  const [newSubcategoryName, setNewSubcategoryName] = useState("");
  const [editingSubcategoryKey, setEditingSubcategoryKey] = useState<string | null>(null);
  const [editingSubcategoryName, setEditingSubcategoryName] = useState("");
  const [newDiscountCode, setNewDiscountCode] = useState("");
  const [newDiscountPercentage, setNewDiscountPercentage] = useState<number | string>("");
  const [newDiscountAmount, setNewDiscountAmount] = useState<number | string>("");
  const [discounts, setDiscounts] = useState<BrandDiscount[]>([]);
  const [productSkus, setProductSkus] = useState<BrandSku[]>([]);
  const [newProductSku, setNewProductSku] = useState("");
  const [editingProductSkuId, setEditingProductSkuId] = useState<string | null>(null);
  const [editingProductSkuCode, setEditingProductSkuCode] = useState("");
  const [editingDiscountId, setEditingDiscountId] = useState<string | null>(null);
  const [editingDiscountCode, setEditingDiscountCode] = useState("");
  const [editingDiscountPercentage, setEditingDiscountPercentage] = useState<number | string>("");
  const [editingDiscountAmount, setEditingDiscountAmount] = useState<number | string>("");
  const [selectedBrand, setSelectedBrand] = useState<BrandSlug>(
    (brandList[0]?.slug as BrandSlug | undefined) ?? "arcade",
  );
  const [categories, setCategories] = useState<CategoryEntry[]>(() => {
    const current = brandList.find((brand) => brand.slug === selectedBrand)?.categories ?? [];
    return current.map((category) => ({
      id: category.slug,
      name: category.name,
      description: category.description ?? "",
      subcategories: category.subcategories ?? [],
      enabled: true,
    }));
  });
  const [isInitialized, setIsInitialized] = useState(false);

  const syncCategoriesToSelectedBrand = useCallback((brandSlug: string) => {
    const current = brandList.find((brand) => brand.slug === brandSlug)?.categories ?? [];
    setCategories(
      current.map((category) => ({
        id: category.slug,
        name: category.name,
        description: category.description ?? "",
        subcategories: category.subcategories ?? [],
        enabled: true,
      })),
    );
  }, []);

  const loadBrandSettings = useCallback(
    (brandSlug: string) => {
      const brand = getBrand(brandSlug);
      if (!brand) return;

      syncCategoriesToSelectedBrand(brandSlug);

      setPaymentMethods(brand.paymentMethods?.length ? brand.paymentMethods : []);

      setShippingMethods(brand.shipping?.methods ?? []);

      setDiscounts(brand.discounts ?? []);
      setProductSkus(brand.productSkus ?? []);

      const shippingThreshold = brand.shipping?.freeShippingThreshold ?? 300;
      setFreeShippingThreshold(shippingThreshold);
      setPendingFreeShippingThreshold(shippingThreshold > 0 ? String(shippingThreshold) : "");
      setFreeShippingConfirmationStatus(null);
      setFreeShippingConfirmed(false);
      setIsInitialized(true);
    },
    [syncCategoriesToSelectedBrand],
  );

  useEffect(() => {
    if (!selectedBrand) return;
    loadBrandSettings(selectedBrand);
  }, [loadBrandSettings, selectedBrand]);

  useEffect(() => {
    void loadAdminSettings({ data: {} }).then((settings) => {
      applyAdminSettings(settings);
      refreshBrandData();
      loadBrandSettings(selectedBrand);
      const setting = settings.find((item) => item.settingKey === "lrg:bank-cbu");
      if (!setting) return;
      try {
        const parsed = JSON.parse(setting.settingValue) as Partial<Record<BrandSlug, string>>;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const nextBankCbus: Partial<Record<BrandSlug, string>> = {
            arcade: parsed.arcade ?? undefined,
            scents: parsed.scents ?? undefined,
            "web-developer": parsed["web-developer"] ?? undefined,
          };
          setBankCbus(nextBankCbus);
          setBankCbu(nextBankCbus[selectedBrand] ?? "");
          return;
        }
      } catch {
        // Migrate the previous single global CBU value below.
      }
      const migratedCbus = {
        arcade: setting.settingValue,
        scents: setting.settingValue,
        "web-developer": setting.settingValue,
      };
      setBankCbus(migratedCbus);
      setBankCbu(setting.settingValue);
    });
  }, [loadBrandSettings, selectedBrand]);

  useEffect(() => {
    setBankCbu(bankCbus[selectedBrand] ?? "");
  }, [bankCbus, selectedBrand]);

  const saveBankCbu = () => {
    const value = bankCbu.trim();
    const next = applyBankCbuToAll
      ? { arcade: value, scents: value, "web-developer": value }
      : { ...bankCbus, [selectedBrand]: value };
    setBankCbus(next);
    void saveAdminSetting({
      data: { settingKey: "lrg:bank-cbu", settingValue: JSON.stringify(next) },
    });
    toast.success("CBU guardado");
  };

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [editingCategorySubtitle, setEditingCategorySubtitle] = useState("");

  const persistCategories = (nextCategories: typeof categories) => {
    const selectedBrandConfig = brandList.find((brand) => brand.slug === selectedBrand);
    if (!selectedBrandConfig) return;

    const updatedCategories = nextCategories.map((category) => ({
      slug:
        category.id ||
        category.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, ""),
      name: category.name.trim(),
      description: category.description?.trim() || category.name.trim(),
      subcategories: category.subcategories ?? [],
    }));

    setCategories(nextCategories);
    void setBrandCategories(selectedBrandConfig.slug, updatedCategories)
      .then(async () => {
        const settings = await loadAdminSettings({ data: {} });
        queryClient.setQueryData(["admin-settings"], settings);
      })
      .catch((error: unknown) => {
        toast.error(
          error instanceof Error ? error.message : "No se pudieron guardar las categorías.",
        );
      });
  };

  const persistDiscounts = (nextDiscounts: BrandDiscount[]) => {
    setDiscounts(nextDiscounts);
    if (isInitialized) setBrandDiscounts(selectedBrand as BrandSlug, nextDiscounts);
  };

  const persistProductSkus = (nextSkus: BrandSku[]) => {
    setProductSkus(nextSkus);
    if (isInitialized) setBrandProductSkus(selectedBrand, nextSkus);
  };

  const addProductSku = () => {
    const code = newProductSku.trim().toUpperCase();
    if (!code || productSkus.some((sku) => sku.code.toUpperCase() === code)) return;
    persistProductSkus([...productSkus, { id: `${Date.now()}-${code}`, code }]);
    setNewProductSku("");
    toast.success("SKU agregado", {
      description: `${code} estará disponible al editar productos.`,
    });
  };

  const editProductSku = (sku: BrandSku) => {
    setEditingProductSkuId(sku.id);
    setEditingProductSkuCode(sku.code);
  };

  const saveProductSku = (id: string) => {
    const code = editingProductSkuCode.trim().toUpperCase();
    if (!code) return;
    if (productSkus.some((sku) => sku.id !== id && sku.code.toUpperCase() === code)) {
      toast.error("Ya existe un SKU con ese código.");
      return;
    }
    persistProductSkus(productSkus.map((sku) => (sku.id === id ? { ...sku, code } : sku)));
    setEditingProductSkuId(null);
    setEditingProductSkuCode("");
    toast.success("SKU actualizado");
  };

  const removeProductSku = (id: string) => {
    persistProductSkus(productSkus.filter((sku) => sku.id !== id));
  };

  const addDiscount = () => {
    const code = newDiscountCode.trim().toUpperCase();
    const percentage = Math.max(0, Math.min(100, Number(newDiscountPercentage) || 0));
    const amount = Math.max(0, Number(newDiscountAmount) || 0);
    const hasValidDiscount = percentage > 0 || amount > 0;
    if (!code || !hasValidDiscount || discounts.some((discount) => discount.code === code)) return;
    persistDiscounts([
      ...discounts,
      { id: `${Date.now()}-${code}`, code, percentage, amount, enabled: true },
    ]);
    setNewDiscountCode("");
    setNewDiscountPercentage("");
    setNewDiscountAmount("");
    const detail = [percentage > 0 ? `${percentage}%` : null, amount > 0 ? `$${amount}` : null]
      .filter(Boolean)
      .join(" + ");
    toast.success("Descuento agregado", {
      description: `${code} aplica ${detail} en ${getBrand(selectedBrand)?.name}.`,
    });
  };

  const toggleDiscount = (id: string) => {
    persistDiscounts(
      discounts.map((discount) =>
        discount.id === id ? { ...discount, enabled: !discount.enabled } : discount,
      ),
    );
  };

  const removeDiscount = (id: string) => {
    persistDiscounts(discounts.filter((discount) => discount.id !== id));
  };

  const startEditingDiscount = (discount: BrandDiscount) => {
    setEditingDiscountId(discount.id);
    setEditingDiscountCode(discount.code);
    setEditingDiscountPercentage(discount.percentage || "");
    setEditingDiscountAmount(discount.amount || "");
  };

  const cancelEditingDiscount = () => {
    setEditingDiscountId(null);
    setEditingDiscountCode("");
    setEditingDiscountPercentage("");
    setEditingDiscountAmount("");
  };

  const saveEditedDiscount = (id: string) => {
    const code = editingDiscountCode.trim().toUpperCase();
    const percentage = Math.max(0, Math.min(100, Number(editingDiscountPercentage) || 0));
    const amount = Math.max(0, Number(editingDiscountAmount) || 0);
    if (!code || (percentage <= 0 && amount <= 0)) return;
    if (discounts.some((discount) => discount.id !== id && discount.code === code)) return;
    persistDiscounts(
      discounts.map((discount) =>
        discount.id === id ? { ...discount, code, percentage, amount } : discount,
      ),
    );
    cancelEditingDiscount();
  };

  const addShippingMethod = () => {
    const trimmed = newShippingMethod.trim();
    if (!trimmed) return;

    const method = {
      id: `${Date.now()}-${trimmed}`,
      name: trimmed,
      enabled: true,
      codeRequired: false,
    };
    const next = [...shippingMethods, method];

    setShippingMethods(next);
    setNewShippingMethod("");

    if (isInitialized) {
      if (applyShippingMethodsToAll) {
        brandList.forEach((brand) => {
          setBrandShippingConfig(brand.slug, {
            freeShippingThreshold: brand.shipping?.freeShippingThreshold ?? 0,
            methods: [...(brand.shipping?.methods ?? []), method],
          });
        });
      } else {
        persistShippingConfig(next);
      }
    }
  };

  const hasFreeShippingThresholdChanges = () => {
    const trimmed = pendingFreeShippingThreshold.trim();
    const parsed = Number(trimmed);
    if (!trimmed || Number.isNaN(parsed) || parsed < 0) return false;

    if (applyFreeShippingToAll) {
      return brandList.some((brand) => (brand.shipping?.freeShippingThreshold ?? 0) !== parsed);
    }

    return parsed !== freeShippingThreshold;
  };

  const confirmFreeShippingThreshold = () => {
    const trimmed = pendingFreeShippingThreshold.trim();
    const parsed = Number(trimmed);
    if (!trimmed || Number.isNaN(parsed) || parsed < 0 || !hasFreeShippingThresholdChanges()) {
      return;
    }

    if (applyFreeShippingToAll) {
      brandList.forEach((brand) => {
        setBrandShippingConfig(brand.slug, {
          freeShippingThreshold: parsed,
          methods: brand.shipping?.methods ?? [],
        });
      });
    } else if (selectedBrand) {
      setBrandShippingConfig(selectedBrand, {
        freeShippingThreshold: parsed,
        methods: shippingMethods,
      });
    }

    setFreeShippingConfirmationStatus(parsed === freeShippingThreshold ? "unchanged" : "confirmed");
    setFreeShippingThreshold(parsed);
    setFreeShippingConfirmed(true);

    toast.success("Envío gratis confirmado", {
      description: applyFreeShippingToAll
        ? `Desde $${parsed} en todas las tiendas`
        : `Desde $${parsed}`,
    });
  };

  const toggleShippingMethod = (id: string) => {
    setShippingMethods((current) => {
      const next = current.map((method) =>
        method.id === id ? { ...method, enabled: !method.enabled } : method,
      );
      if (isInitialized) {
        persistShippingConfig(next);
      }
      return next;
    });
  };

  const toggleShippingMethodCodeRequired = (id: string) => {
    setShippingMethods((current) => {
      const next = current.map((method) =>
        method.id === id ? { ...method, codeRequired: !method.codeRequired } : method,
      );
      if (isInitialized) {
        persistShippingConfig(next);
      }
      return next;
    });
  };

  const startEditingMethod = (method: { id: string; name: string }) => {
    setEditingMethodId(method.id);
    setEditingMethodName(method.name);
  };

  const saveEditedMethod = (id: string) => {
    const trimmed = editingMethodName.trim();
    if (!trimmed) return;
    setShippingMethods((current) => {
      const next = current.map((method) =>
        method.id === id ? { ...method, name: trimmed } : method,
      );
      if (isInitialized) {
        persistShippingConfig(next);
      }
      return next;
    });
    setEditingMethodId(null);
    setEditingMethodName("");
  };

  const removeShippingMethod = (id: string) => {
    setShippingMethods((current) => {
      const next = current.filter((method) => method.id !== id);
      if (isInitialized && selectedBrand) {
        setBrandShippingConfig(selectedBrand, {
          freeShippingThreshold,
          methods: next,
        });
      }
      return next;
    });
  };

  const persistShippingConfig = (
    methods: BrandPaymentMethod[],
    threshold = freeShippingThreshold,
  ) => {
    if (!selectedBrand) return;
    setBrandShippingConfig(selectedBrand, {
      freeShippingThreshold: threshold,
      methods,
    });
  };

  const persistPaymentMethods = (methods: BrandPaymentMethod[]) => {
    if (!selectedBrand) return;
    setBrandPaymentMethods(selectedBrand, methods);
  };

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description?: string;
    onConfirm: () => void;
  }>({ open: false, title: "", description: undefined, onConfirm: () => {} });

  const togglePaymentMethod = (id: string) => {
    setPaymentMethods((current) => {
      const next = current.map((method) =>
        method.id === id ? { ...method, enabled: !method.enabled } : method,
      );
      if (isInitialized) {
        persistPaymentMethods(next);
      }
      return next;
    });
  };

  const startEditingPaymentMethod = (method: { id: string; name: string }) => {
    setEditingPaymentMethodId(method.id);
    setEditingPaymentMethodName(method.name);
  };

  const saveEditedPaymentMethod = (id: string) => {
    const trimmed = editingPaymentMethodName.trim();
    if (!trimmed) return;
    setPaymentMethods((current) => {
      const next = current.map((method) =>
        method.id === id ? { ...method, name: trimmed } : method,
      );
      if (isInitialized) {
        persistPaymentMethods(next);
      }
      return next;
    });
    setEditingPaymentMethodId(null);
    setEditingPaymentMethodName("");
  };

  const removePaymentMethod = (id: string) => {
    setPaymentMethods((current) => {
      const next = current.filter((method) => method.id !== id);
      if (isInitialized) {
        persistPaymentMethods(next);
      }
      return next;
    });
  };

  const addPaymentMethod = () => {
    const trimmed = newPaymentMethod.trim();
    if (!trimmed) return;

    const method = {
      id: `${Date.now()}-${trimmed}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
      name: trimmed,
      enabled: true,
    };
    const next = [...paymentMethods, method];

    setPaymentMethods(next);
    setNewPaymentMethod("");
    if (isInitialized) {
      if (applyPaymentMethodsToAll) {
        brandList.forEach((brand) => {
          setBrandPaymentMethods(brand.slug, [...(brand.paymentMethods ?? []), method]);
        });
      } else {
        persistPaymentMethods(next);
      }
    }
  };

  type SubcategoryNode = {
    slug: string;
    name: string;
    children?: SubcategoryNode[];
  };

  const collectSubcategorySlugs = (items: SubcategoryNode[] = []): Set<string> => {
    const set = new Set<string>();
    const walk = (current: SubcategoryNode[]) => {
      current.forEach((item) => {
        set.add(item.slug);
        walk(item.children ?? []);
      });
    };
    walk(items);
    return set;
  };

  const appendSubcategoryToTree = (
    items: SubcategoryNode[] = [],
    parentSlug: string | null,
    name: string,
  ): SubcategoryNode[] => {
    const cleanName = name.trim();
    if (!cleanName) return items;

    const baseSlug = `${parentSlug ?? "root"}-${cleanName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const usedSlugs = collectSubcategorySlugs(items);
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);

    const node: SubcategoryNode = {
      slug,
      name: cleanName,
      children: [],
    };

    if (!parentSlug) {
      return [...items, node];
    }

    return items.map((item) => {
      if (item.slug === parentSlug) {
        return { ...item, children: [...(item.children ?? []), node] };
      }
      if (item.children?.length) {
        return {
          ...item,
          children: appendSubcategoryToTree(item.children, parentSlug, cleanName),
        };
      }
      return item;
    });
  };

  const updateSubcategoryInTree = (
    items: SubcategoryNode[] = [],
    targetSlug: string,
    nextName: string,
  ): SubcategoryNode[] =>
    items.map((item) => {
      if (item.slug === targetSlug) {
        return { ...item, name: nextName };
      }
      if (item.children?.length) {
        return { ...item, children: updateSubcategoryInTree(item.children, targetSlug, nextName) };
      }
      return item;
    });

  const removeSubcategoryFromTree = (
    items: SubcategoryNode[] = [],
    targetSlug: string,
  ): SubcategoryNode[] =>
    items
      .filter((item) => item.slug !== targetSlug)
      .map((item) => ({
        ...item,
        children: item.children ? removeSubcategoryFromTree(item.children, targetSlug) : [],
      }));

  const addCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    const next = [
      ...categories,
      {
        id: `${Date.now()}-${trimmed}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, ""),
        name: trimmed,
        description: "",
        enabled: true,
      },
    ];
    persistCategories(next);
    setNewCategory("");
  };

  const toggleCategory = (id: string) => {
    const next = categories.map((category) =>
      category.id === id ? { ...category, enabled: !category.enabled } : category,
    );
    persistCategories(next);
  };

  const addSubcategory = (categoryId: string, parentSlugs: string[] = []) => {
    const name = newSubcategoryName.trim();
    if (!name) return;

    const next = categories.map((category) => {
      if (category.id !== categoryId) return category;
      const nextChildren = parentSlugs.reduce(
        (items, parentSlug) => appendSubcategoryToTree(items, parentSlug, name),
        (category.subcategories ?? []) as SubcategoryNode[],
      );
      const updatedChildren = parentSlugs.length
        ? nextChildren
        : appendSubcategoryToTree(nextChildren, null, name);
      return { ...category, subcategories: updatedChildren };
    });

    persistCategories(next);
    setNewSubcategoryName("");
    setNewSubcategoryParentSlugs([]);
    setEditingSubcategoryKey(null);
  };

  const removeSubcategory = (categoryId: string, subcategorySlug: string) => {
    persistCategories(
      categories.map((category) => {
        if (category.id !== categoryId) return category;
        return {
          ...category,
          subcategories: removeSubcategoryFromTree(
            (category.subcategories ?? []) as SubcategoryNode[],
            subcategorySlug,
          ),
        };
      }),
    );
  };

  const saveSubcategory = (categoryId: string, subcategorySlug: string) => {
    const name = editingSubcategoryName.trim();
    if (!name) return;
    persistCategories(
      categories.map((category) => {
        if (category.id !== categoryId) return category;
        return {
          ...category,
          subcategories: updateSubcategoryInTree(
            (category.subcategories ?? []) as SubcategoryNode[],
            subcategorySlug,
            name,
          ),
        };
      }),
    );
    setEditingSubcategoryKey(null);
    setEditingSubcategoryName("");
  };

  const startEditingCategory = (category: { id: string; name: string; description?: string }) => {
    setEditingCategoryId(category.id);
    setEditingCategoryName(category.name);
    setEditingCategorySubtitle(category.description ?? "");
  };

  const saveEditedCategory = (id: string) => {
    const trimmed = editingCategoryName.trim();
    if (!trimmed) return;
    const currentCategory = categories.find((category) => category.id === id);
    if (!currentCategory) return;
    const hasChanged = trimmed !== currentCategory.name.trim();
    if (!hasChanged) {
      setEditingCategoryId(null);
      setEditingCategoryName("");
      setEditingCategorySubtitle("");
      return;
    }
    const next = categories.map((category) =>
      category.id === id
        ? { ...category, name: trimmed, description: editingCategorySubtitle.trim() }
        : category,
    );
    persistCategories(next);
    setEditingCategoryId(null);
    setEditingCategoryName("");
    setEditingCategorySubtitle("");
  };

  const removeCategory = (id: string) => {
    const next = categories.filter((category) => category.id !== id);
    persistCategories(next);
  };

  const handleBrandChange = (brandSlug: BrandSlug) => {
    if (selectedBrand && isInitialized) {
      persistShippingConfig(shippingMethods, freeShippingThreshold);
      persistPaymentMethods(paymentMethods);
    }
    setSelectedBrand(brandSlug);
  };

  const nextBankCbuForBrand = (brandSlug: string): string => {
    const key = brandSlug as BrandSlug;
    return bankCbus[key] ?? "";
  };

  const selectedBrandName =
    brandList.find((brand) => brand.slug === selectedBrand)?.name ?? "Sin tienda seleccionada";
  const subcategoryDialogCategory = categories.find(
    (category) => category.id === subcategoryDialogCategoryId,
  );
  const getSubcategorySelectionKey = (categoryId: string, slug: string) => `${categoryId}:${slug}`;
  const normalizeSubcategorySelectionKey = (selectionKey: string) =>
    selectionKey.split(":").slice(1).join(":");

  const renderSubcategoryNode = (
    node: SubcategoryNode,
    categoryId: string,
    depth = 0,
  ): React.ReactElement => {
    const currentKey = `${categoryId}|${node.slug}`;
    const isEditing = editingSubcategoryKey === currentKey;

    return (
      <div key={node.slug} className="space-y-2">
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border p-3",
            depth === 0 ? "border-input bg-background" : "border-amber-500/30 bg-amber-500/10",
          )}
          style={{ marginLeft: depth * 14 }}
        >
          {isEditing ? (
            <>
              <Input
                value={editingSubcategoryName}
                onChange={(event) => setEditingSubcategoryName(event.target.value)}
                className="h-8 min-w-0 flex-1 text-sm"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!editingSubcategoryName.trim()}
                onClick={() => saveSubcategory(categoryId, node.slug)}
                className="h-8 gap-1 px-2 text-sm text-green-600 hover:bg-green-100/80 hover:text-green-700"
              >
                <Check className="size-4" /> Guardar
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditingSubcategoryKey(null);
                  setEditingSubcategoryName("");
                }}
                className="h-8 gap-1 px-2 text-sm text-destructive hover:bg-destructive/10"
              >
                <X className="size-4" /> Cancelar
              </Button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 text-sm font-medium">{node.name}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditingSubcategoryKey(currentKey);
                  setEditingSubcategoryName(node.name);
                }}
                className="h-8 gap-1 px-2 text-sm"
              >
                <Pencil className="size-4" /> Editar
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const selectionKey = getSubcategorySelectionKey(categoryId, node.slug);
                  setNewSubcategoryParentSlugs((current) =>
                    current.includes(selectionKey)
                      ? current.filter((key) => key !== selectionKey)
                      : [...current, selectionKey],
                  );
                  setNewSubcategoryName("");
                }}
                className={cn(
                  "h-8 gap-1 px-2 text-sm",
                  newSubcategoryParentSlugs.includes(
                    getSubcategorySelectionKey(categoryId, node.slug),
                  ) && "border-primary bg-primary/10 text-primary",
                )}
              >
                <Plus className="size-4" /> Subcat.
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeSubcategory(categoryId, node.slug)}
                className="h-8 gap-1 px-2 text-sm text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" /> Eliminar
              </Button>
            </>
          )}
        </div>
        {node.children?.length ? (
          <div className="space-y-2">
            {node.children.map((child) => renderSubcategoryNode(child, categoryId, depth + 1))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <ConfirmDialog
            open={confirmState.open}
            onOpenChange={(open) => setConfirmState((s) => ({ ...s, open }))}
            title={confirmState.title}
            description={confirmState.description}
            confirmLabel="Eliminar"
            cancelLabel="Cancelar"
            onConfirm={() => {
              confirmState.onConfirm();
              setConfirmState((s) => ({ ...s, open: false }));
            }}
          />
          <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
            Ajustes del panel
          </p>
          <h1 className="mt-2 text-3xl font-semibold">Configuración</h1>
        </div>
      </div>

      <section className="mt-6 rounded-3xl border border-border/60 bg-surface/90 p-6">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Store className="size-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Tiendas disponibles</h2>
            <p className="text-sm text-muted-foreground">Seleccionar tienda a configurar.</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {brandList.map((brand) => {
            const active = selectedBrand === brand.slug;
            return (
              <button
                key={brand.slug}
                type="button"
                onClick={() => handleBrandChange(brand.slug)}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                  active
                    ? "border-primary bg-primary/10 text-primary shadow-sm"
                    : "border-border/60 bg-background/90 text-foreground hover:bg-background/95",
                )}
              >
                {brand.name}
              </button>
            );
          })}
        </div>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-1">
        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Truck className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Métodos de envíos</h2>
              <p className="text-sm text-muted-foreground">
                Configurar los métodos de envíos disponibles en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>{" "}
            </div>
          </div>

          <div className="mt-6">
            <Label htmlFor="freeShippingThreshold">Envío gratis desde ($)</Label>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
              <div className="flex items-center gap-2 sm:contents">
                <Input
                  id="freeShippingThreshold"
                  type="number"
                  value={pendingFreeShippingThreshold}
                  onChange={(event) => setPendingFreeShippingThreshold(event.target.value)}
                  className="h-9 min-w-0 flex-1 sm:w-[28%] sm:max-w-42.5 sm:flex-none"
                />
                <Button
                  size="sm"
                  onClick={confirmFreeShippingThreshold}
                  disabled={!hasFreeShippingThresholdChanges()}
                  className="h-8 shrink-0 gap-1 px-2 text-xs sm:gap-2 sm:text-sm"
                >
                  <Check className="size-3.5 sm:size-4" />
                  Confirmar
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-2 py-1 sm:w-fit sm:flex-none sm:justify-start sm:gap-3 sm:px-3">
                  <span className="truncate text-xs sm:text-sm">Aplicar a todas las tiendas</span>
                  <Switch
                    checked={applyFreeShippingToAll}
                    onCheckedChange={setApplyFreeShippingToAll}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
                <Input
                  id="newShippingMethod"
                  value={newShippingMethod}
                  onChange={(event) => setNewShippingMethod(event.target.value)}
                  placeholder="Escribir nuevo método de envío"
                  className="h-9 min-w-0 w-full sm:w-[70%] sm:max-w-107.5"
                />
                <div className="flex items-center gap-2">
                  <label className="inline-flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-2 py-1 sm:w-fit sm:flex-none sm:justify-start sm:gap-3 sm:px-3">
                    <span className="truncate text-xs sm:text-sm">Aplicar a todas las tiendas</span>
                    <Switch
                      checked={applyShippingMethodsToAll}
                      onCheckedChange={setApplyShippingMethodsToAll}
                    />
                  </label>
                  <Button
                    size="sm"
                    onClick={addShippingMethod}
                    disabled={!newShippingMethod.trim()}
                    className="h-8 shrink-0 gap-1 px-2 text-xs sm:h-9 sm:gap-2 sm:text-sm"
                  >
                    <Plus className="size-3.5 sm:size-4" />
                    Agregar
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              {shippingMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                    {editingMethodId === method.id ? (
                      <Input
                        value={editingMethodName}
                        onChange={(event) => setEditingMethodName(event.target.value)}
                        className="min-w-35"
                      />
                    ) : (
                      method.name
                    )}
                  </div>

                  <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                    {editingMethodId === method.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => saveEditedMethod(method.id)}
                          disabled={
                            !editingMethodName.trim() || editingMethodName.trim() === method.name
                          }
                          className="h-8 gap-1 rounded-md border border-transparent bg-transparent px-2 text-sm text-green-600 shadow-none hover:bg-green-100/80 hover:text-green-700 hover:shadow-none disabled:cursor-not-allowed disabled:bg-transparent disabled:text-green-700/40 disabled:opacity-100"
                        >
                          <Check className="h-4 w-4" />
                          Guardar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingMethodId(null);
                            setEditingMethodName("");
                          }}
                          className="h-8 gap-2 px-3 text-sm text-destructive hover:bg-destructive/10"
                        >
                          <X className="h-4 w-4" />
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-nowrap items-center gap-1">
                          <label className="inline-flex h-8 min-w-0 items-center gap-1 rounded-2xl border border-border/60 bg-background/80 px-2">
                            <span className="truncate text-xs">
                              {method.enabled ? "Disponible" : "No disponible"}
                            </span>
                            <Switch
                              className="scale-90"
                              checked={method.enabled}
                              onCheckedChange={() => toggleShippingMethod(method.id)}
                            />
                          </label>
                          <label className="inline-flex h-8 min-w-0 items-center gap-1 rounded-2xl border border-border/60 bg-background/80 px-2">
                            <span className="truncate text-xs">Requiere código</span>
                            <Switch
                              className="scale-90"
                              checked={Boolean(method.codeRequired)}
                              onCheckedChange={() => toggleShippingMethodCodeRequired(method.id)}
                            />
                          </label>
                        </div>
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEditingMethod(method)}
                            className="flex-1 gap-2 sm:flex-none"
                          >
                            <Pencil className="h-4 w-4" />
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Eliminar "${method.name}"?`,
                                description: "Esta acción no se puede deshacer.",
                                onConfirm: () => removeShippingMethod(method.id),
                              })
                            }
                            className="flex-1 gap-2 px-3 text-sm text-destructive hover:bg-destructive/10 sm:flex-none"
                          >
                            <Trash2 className="h-4 w-4" />
                            Eliminar
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Dialog
          open={subcategoryDialogCategoryId !== null}
          onOpenChange={(open) => {
            if (!open) {
              setSubcategoryDialogCategoryId(null);
              setNewSubcategoryParentSlugs([]);
              setEditingCategoryId(null);
              setNewSubcategoryName("");
            }
          }}
        >
          <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[min(88vh,42rem)] overflow-y-auto p-4 sm:w-full sm:p-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span>{subcategoryDialogCategory?.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  onClick={() => {
                    if (!subcategoryDialogCategory) return;
                    setEditingCategoryId((current) =>
                      current === subcategoryDialogCategory.id
                        ? null
                        : subcategoryDialogCategory.id,
                    );
                  }}
                  aria-label="Editar nombre de categoría"
                  title="Editar nombre de categoría"
                >
                  <Pencil className="size-4" />
                </Button>
              </DialogTitle>
              <DialogDescription>
                Editá la categoría y administrá sus subcategorías.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              {subcategoryDialogCategory && editingCategoryId === subcategoryDialogCategory.id && (
                <div className="rounded-xl border border-border/60 bg-surface/50 p-3">
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Label htmlFor="modal-category-name">Nombre</Label>
                      <Input
                        id="modal-category-name"
                        value={editingCategoryName}
                        onChange={(event) => setEditingCategoryName(event.target.value)}
                        className="h-9 w-full"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={() => saveEditedCategory(subcategoryDialogCategory.id)}
                      disabled={
                        !editingCategoryName.trim() ||
                        editingCategoryName.trim() === subcategoryDialogCategory.name.trim()
                      }
                      className="h-9 shrink-0 gap-2"
                    >
                      <Check className="size-4" />
                      Confirmar
                    </Button>
                  </div>
                </div>
              )}
              {subcategoryDialogCategory?.subcategories?.map((subcategory) =>
                renderSubcategoryNode(subcategory as SubcategoryNode, subcategoryDialogCategory.id),
              )}
              {!subcategoryDialogCategory?.subcategories?.length && (
                <p className="py-3 text-center text-sm text-muted-foreground">
                  Todavía no hay subcategorías.
                </p>
              )}
              <div className="flex gap-2 pt-2">
                <Input
                  value={newSubcategoryName}
                  onChange={(event) => setNewSubcategoryName(event.target.value)}
                  placeholder="Nueva subcategoría"
                  className="h-9 min-w-0"
                />
                <Button
                  type="button"
                  onClick={() =>
                    subcategoryDialogCategoryId &&
                    addSubcategory(
                      subcategoryDialogCategoryId,
                      newSubcategoryParentSlugs.map(normalizeSubcategorySelectionKey),
                    )
                  }
                  disabled={!newSubcategoryName.trim()}
                  className="h-9 shrink-0 gap-2"
                >
                  <Plus className="size-4" /> Agregar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CreditCard className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Métodos de pago</h2>
              <p className="text-sm text-muted-foreground">
                Configurar los métodos de pagos disponibles en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
              <Input
                id="newPaymentMethod"
                value={newPaymentMethod}
                onChange={(event) => setNewPaymentMethod(event.target.value)}
                placeholder="Escribir nuevo método de pago"
                className="h-9 min-w-0 w-full sm:w-[70%] sm:max-w-107.5"
              />
              <div className="flex items-center gap-2">
                <label className="inline-flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-2 py-1 sm:w-fit sm:flex-none sm:justify-start sm:gap-3 sm:px-3">
                  <span className="truncate text-xs sm:text-sm">Aplicar a todas las tiendas</span>
                  <Switch
                    checked={applyPaymentMethodsToAll}
                    onCheckedChange={setApplyPaymentMethodsToAll}
                  />
                </label>
                <Button
                  size="sm"
                  onClick={addPaymentMethod}
                  disabled={!newPaymentMethod.trim()}
                  className="h-8 shrink-0 gap-1 px-2 text-xs sm:h-9 sm:gap-2 sm:text-sm"
                >
                  <Plus className="size-3.5 sm:size-4" />
                  Agregar
                </Button>
              </div>
            </div>

            <div className="grid gap-2">
              {paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                    {editingPaymentMethodId === method.id ? (
                      <Input
                        value={editingPaymentMethodName}
                        onChange={(event) => setEditingPaymentMethodName(event.target.value)}
                        className="min-w-35 w-full"
                      />
                    ) : (
                      method.name
                    )}
                  </div>

                  <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:flex-row sm:items-center">
                    {editingPaymentMethodId === method.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => saveEditedPaymentMethod(method.id)}
                          disabled={
                            !editingPaymentMethodName.trim() ||
                            editingPaymentMethodName.trim() === method.name
                          }
                          className="h-8 gap-1 rounded-md border border-transparent bg-transparent px-2 text-sm text-green-600 shadow-none hover:bg-green-100/80 hover:text-green-700 hover:shadow-none disabled:cursor-not-allowed disabled:bg-transparent disabled:text-green-700/40 disabled:opacity-100"
                        >
                          <Check className="h-4 w-4" />
                          Guardar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingPaymentMethodId(null);
                            setEditingPaymentMethodName("");
                          }}
                          className="h-8 gap-2 px-3 text-sm text-destructive hover:bg-destructive/10"
                        >
                          <X className="h-4 w-4" />
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="flex w-full flex-nowrap items-center gap-1 sm:w-auto sm:gap-2">
                          <label className="inline-flex h-8 shrink-0 items-center gap-1 rounded-2xl border border-border/60 bg-background/80 px-1.5 sm:gap-2 sm:px-2">
                            <span className="text-[11px] sm:text-sm">
                              {method.enabled ? "Disponible" : "No disponible"}
                            </span>
                            <Switch
                              className="scale-90"
                              checked={method.enabled}
                              onCheckedChange={() => togglePaymentMethod(method.id)}
                            />
                          </label>
                          <div className="flex min-w-0 flex-1 items-center gap-1 sm:w-auto sm:flex-none sm:gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => startEditingPaymentMethod(method)}
                              className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                            >
                              <Pencil className="size-3.5 sm:size-4" />
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: `Eliminar "${method.name}"?`,
                                  description: "Esta acción no se puede deshacer.",
                                  onConfirm: () => removePaymentMethod(method.id),
                                })
                              }
                              className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] text-destructive hover:bg-destructive/10 sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                            >
                              <Trash2 className="size-3.5 sm:size-4" />
                              Eliminar
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Landmark className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Transferencia bancaria</h2>
              <p className="text-sm text-muted-foreground">
                Agregar CBU para recibir transferencias en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
            <div className="w-full sm:w-[70%] sm:max-w-107.5">
              <Input
                id="bank-cbu"
                value={bankCbu}
                onChange={(event) => setBankCbu(event.target.value)}
                placeholder="Escribir CBU para pagos en transferencia bancaria"
                aria-label="CBU para pagos en transferencia bancaria"
                inputMode="numeric"
                className="h-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-2 py-1 sm:w-fit sm:flex-none sm:justify-start sm:gap-3 sm:px-3">
                <span className="truncate text-xs sm:text-sm">Aplicar a todas las tiendas</span>
                <Switch checked={applyBankCbuToAll} onCheckedChange={setApplyBankCbuToAll} />
              </label>
              <Button
                type="button"
                size="sm"
                onClick={saveBankCbu}
                disabled={
                  !bankCbu.trim() || bankCbu.trim() === (bankCbus[selectedBrand] ?? "").trim()
                }
                className="h-8 shrink-0 gap-1 px-2 text-xs sm:h-9 sm:gap-2 sm:text-sm"
              >
                <Check className="size-3.5 sm:size-4" /> Guardar
              </Button>
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Tags className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Categorías</h2>
              <p className="text-sm text-muted-foreground">
                Configurar las categorías y subcategorías en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input
                id="newCategory"
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="Escribir nueva categoría"
                className="h-9 min-w-0 w-full sm:w-[70%] sm:max-w-107.5"
              />
              <Button
                onClick={addCategory}
                size="sm"
                disabled={!newCategory.trim()}
                className="h-9 shrink-0 gap-2"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </Button>
            </div>

            <div className="grid gap-2">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                    <div className="space-y-3">
                      <div>{category.name}</div>
                      {(category.subcategories ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {(category.subcategories ?? []).map((subcategory) => (
                            <span
                              key={subcategory.slug}
                              className="rounded-md bg-primary/10 px-2 py-1 text-xs font-normal text-primary"
                            >
                              {subcategory.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                    {editingCategoryId === category.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingCategoryId(null);
                            setEditingCategoryName("");
                            setEditingCategorySubtitle("");
                          }}
                          className="gap-2 text-destructive hover:bg-destructive/10"
                        >
                          <X className="h-4 w-4" />
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="flex w-full flex-nowrap items-center gap-1 sm:w-auto sm:gap-2">
                          <label className="inline-flex h-8 shrink-0 items-center gap-1 rounded-2xl border border-border/60 bg-background/80 px-1.5 sm:gap-2 sm:px-2">
                            <span className="text-[11px] sm:text-sm">
                              {category.enabled ? "Disponible" : "No disponible"}
                            </span>
                            <Switch
                              className="scale-90"
                              checked={category.enabled}
                              onCheckedChange={() => toggleCategory(category.id)}
                            />
                          </label>

                          <div className="flex min-w-0 flex-1 items-center gap-1 sm:w-auto sm:flex-none sm:gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCategoryName(category.name);
                                setEditingCategorySubtitle(category.description ?? "");
                                setEditingCategoryId(category.id);
                                setSubcategoryDialogCategoryId(category.id);
                                setNewSubcategoryName("");
                                setNewSubcategoryParentSlugs([]);
                              }}
                              className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                            >
                              <Pencil className="size-3.5 sm:size-4" />
                              Editar
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] text-destructive hover:bg-destructive/10 sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: `Eliminar "${category.name}"?`,
                                  description: "Esta acción no se puede deshacer.",
                                  onConfirm: () => removeCategory(category.id),
                                })
                              }
                            >
                              <Trash2 className="size-3.5 sm:size-4" />
                              Eliminar
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <BadgePercent className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Descuentos</h2>
              <p className="text-sm text-muted-foreground">
                Agregar códigos de descuento propios en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full space-y-2 sm:w-[70%] sm:max-w-107.5">
              <Input
                id="newDiscountCode"
                value={newDiscountCode}
                onChange={(event) => setNewDiscountCode(event.target.value)}
                placeholder="Escribir código de descuento"
                autoComplete="off"
                className="h-9"
              />
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <div className="min-w-0 flex-1 space-y-2 sm:w-28 sm:flex-none">
                <Label htmlFor="newDiscountPercentage">Porcentaje (%)</Label>
                <Input
                  id="newDiscountPercentage"
                  type="number"
                  min={0}
                  max={100}
                  value={newDiscountPercentage}
                  onChange={(event) => setNewDiscountPercentage(Number(event.target.value))}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2 sm:w-28 sm:flex-none">
                <Label htmlFor="newDiscountAmount">Monto ($)</Label>
                <Input
                  id="newDiscountAmount"
                  type="number"
                  min={0}
                  value={newDiscountAmount}
                  onChange={(event) => setNewDiscountAmount(Number(event.target.value))}
                />
              </div>
            </div>
            <Button
              onClick={addDiscount}
              size="sm"
              disabled={
                !newDiscountCode.trim() ||
                (Number(newDiscountPercentage || 0) <= 0 && Number(newDiscountAmount || 0) <= 0)
              }
              className="h-9 shrink-0 gap-2"
            >
              <Plus className="size-4" /> Agregar
            </Button>
          </div>

          <div className="mt-5 grid gap-2">
            {discounts.map((discount) => (
              <div
                key={discount.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                {editingDiscountId === discount.id ? (
                  <div className="grid w-full gap-3 sm:grid-cols-[1.5fr_1fr_1fr]">
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor={`discount-code-${discount.id}`}>Código</Label>
                      <Input
                        id={`discount-code-${discount.id}`}
                        value={editingDiscountCode}
                        onChange={(event) => setEditingDiscountCode(event.target.value)}
                        placeholder="Código"
                        className="h-9"
                      />
                    </div>
                    <div className="col-span-1 flex gap-2 sm:contents">
                      <div className="min-w-0 flex-1 space-y-2 sm:flex-none">
                        <Label htmlFor={`discount-percentage-${discount.id}`}>Porcentaje (%)</Label>
                        <Input
                          id={`discount-percentage-${discount.id}`}
                          type="number"
                          min={0}
                          max={100}
                          value={editingDiscountPercentage}
                          onChange={(event) => setEditingDiscountPercentage(event.target.value)}
                          className="h-9 w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2 sm:flex-none">
                        <Label htmlFor={`discount-amount-${discount.id}`}>Monto ($)</Label>
                        <Input
                          id={`discount-amount-${discount.id}`}
                          type="number"
                          min={0}
                          value={editingDiscountAmount}
                          onChange={(event) => setEditingDiscountAmount(event.target.value)}
                          className="h-9 w-full"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-semibold">{discount.code}</span>
                    <span className="text-sm text-muted-foreground">
                      {[
                        discount.percentage > 0 ? `${discount.percentage}%` : null,
                        discount.amount > 0 ? `$${discount.amount}` : null,
                      ]
                        .filter(Boolean)
                        .join(" + ") || "Sin descuento"}
                    </span>
                  </div>
                )}
                <div className="flex w-full flex-nowrap items-center gap-1 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
                  {editingDiscountId === discount.id ? (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => saveEditedDiscount(discount.id)}
                        disabled={
                          !editingDiscountCode.trim() ||
                          (Number(editingDiscountPercentage || 0) <= 0 &&
                            Number(editingDiscountAmount || 0) <= 0)
                        }
                        className="h-8 gap-1 text-green-600 hover:bg-green-100/80 hover:text-green-700"
                      >
                        <Check className="size-4" /> Guardar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={cancelEditingDiscount}
                        className="h-8 gap-2 text-destructive hover:bg-destructive/10"
                      >
                        <X className="size-4" /> Cancelar
                      </Button>
                    </>
                  ) : (
                    <>
                      <label className="inline-flex h-8 shrink-0 items-center gap-1 rounded-2xl border border-border/60 bg-background/80 px-1.5 sm:gap-2 sm:px-2">
                        <span className="text-[11px] sm:text-sm">
                          {discount.enabled ? "Activo" : "Inactivo"}
                        </span>
                        <Switch
                          checked={discount.enabled}
                          onCheckedChange={() => toggleDiscount(discount.id)}
                        />
                      </label>
                      <div className="flex min-w-0 flex-1 items-center gap-1 sm:w-auto sm:flex-none sm:gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startEditingDiscount(discount)}
                          className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                        >
                          <Pencil className="size-3.5 sm:size-4" /> Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-w-0 flex-1 gap-1 px-1.5 text-[11px] text-destructive hover:bg-destructive/10 sm:flex-none sm:gap-2 sm:px-2 sm:text-sm"
                          onClick={() => removeDiscount(discount.id)}
                        >
                          <Trash2 className="size-3.5 sm:size-4" /> Eliminar
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
            {discounts.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No hay descuentos configurados para esta tienda.
              </p>
            )}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Barcode className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">SKU</h2>
              <p className="text-sm text-muted-foreground">
                Administrá códigos internos disponibles para identificar productos en{" "}
                {getBrand(selectedBrand)?.name ?? "esta tienda"}.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full space-y-2 sm:max-w-107.5">
              <Label htmlFor="new-product-sku">SKU</Label>
              <Input
                id="new-product-sku"
                value={newProductSku}
                onChange={(event) => setNewProductSku(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addProductSku();
                  }
                }}
                placeholder="Escribir código SKU"
                autoComplete="off"
              />
            </div>
            <Button
              type="button"
              onClick={addProductSku}
              size="sm"
              disabled={
                !newProductSku.trim() ||
                productSkus.some(
                  (sku) => sku.code.toUpperCase() === newProductSku.trim().toUpperCase(),
                )
              }
              className="h-9 shrink-0 gap-2"
            >
              <Plus className="size-4" /> Agregar
            </Button>
          </div>

          <div className="mt-5 grid gap-2">
            {productSkus.map((sku) => (
              <div
                key={sku.id}
                className="flex flex-row items-center gap-2 rounded-2xl border border-border/60 bg-background/80 p-3 sm:justify-between sm:p-4"
              >
                {editingProductSkuId === sku.id ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={`product-sku-${sku.id}`} className="sr-only">
                        Nombre del SKU
                      </Label>
                      <Input
                        id={`product-sku-${sku.id}`}
                        value={editingProductSkuCode}
                        onChange={(event) => setEditingProductSkuCode(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveProductSku(sku.id);
                          if (event.key === "Escape") {
                            setEditingProductSkuId(null);
                            setEditingProductSkuCode("");
                          }
                        }}
                        autoFocus
                        className="h-9 w-full min-w-0 px-2 text-sm"
                      />
                    </div>
                    <div className="flex shrink-0 flex-nowrap items-center gap-0.5 sm:gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => saveProductSku(sku.id)}
                        disabled={!editingProductSkuCode.trim()}
                        className="h-8 gap-1 px-1.5 text-[10px] text-green-600 hover:bg-green-100/80 hover:text-green-700 sm:px-2 sm:text-sm"
                      >
                        <Check className="size-3.5 sm:size-4" /> Guardar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingProductSkuId(null);
                          setEditingProductSkuCode("");
                        }}
                        className="h-8 gap-1 px-1.5 text-[10px] text-destructive hover:bg-destructive/10 sm:gap-2 sm:px-2 sm:text-sm"
                      >
                        <X className="size-3.5 sm:size-4" /> Cancelar
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate font-semibold">{sku.code}</span>
                    <div className="flex shrink-0 flex-nowrap items-center gap-0.5 sm:gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => editProductSku(sku)}
                        className="shrink-0 gap-1 px-1.5 text-[10px] sm:gap-2 sm:px-2 sm:text-sm"
                      >
                        <Pencil className="size-3.5 sm:size-4" /> Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0 gap-1 px-1.5 text-[10px] text-destructive hover:bg-destructive/10 sm:gap-2 sm:px-2 sm:text-sm"
                        onClick={() => removeProductSku(sku.id)}
                      >
                        <Trash2 className="size-3.5 sm:size-4" /> Eliminar
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {productSkus.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No hay SKU configurados para esta tienda.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
