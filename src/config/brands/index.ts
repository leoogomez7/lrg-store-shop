import { arcadeConfig } from "./arcade.config";
import { scentsConfig } from "./scents.config";
import { webDesignConfig } from "./web-developer.config";
import { saveAdminSetting } from "@/server/persistence";
import type {
  BrandCategory,
  BrandConfig,
  BrandContactPresentation,
  BrandDiscount,
  BrandSku,
  BrandPaymentMethod,
  BrandShippingConfig,
  BrandSlug,
  StoreShopContact,
  StoreShopContactItem,
} from "./types";

const CATEGORY_STORAGE_KEY = "lrg-brand-categories-v1";
const CONTACT_STORAGE_KEY = "lrg-brand-contact-v1";
const STORE_SHOP_CONTACT_STORAGE_KEY = "lrg-store-shop-contact-v1";
const BRAND_PRESENTATION_STORAGE_KEY = "lrg-brand-contact-presentation-v1";
const PAYMENT_METHODS_STORAGE_KEY = "lrg:paymentMethods";
const SHIPPING_METHODS_STORAGE_KEY = "lrg:shippingMethods";
const FREE_SHIPPING_THRESHOLD_STORAGE_KEY = "lrg:freeShippingThreshold";
const DISCOUNTS_STORAGE_KEY = "lrg:discounts";
const PRODUCT_SKUS_STORAGE_KEY = "lrg:productSkus";
const DEFAULT_FREE_SHIPPING_THRESHOLD = 0;
const DEFAULT_SHIPPING_METHODS: BrandPaymentMethod[] = [];

const remoteAdminSettings: Record<string, unknown> = {};

function persistAdminSetting(settingKey: string, value: unknown) {
  remoteAdminSettings[settingKey] = value;
  return saveAdminSetting({ data: { settingKey, settingValue: JSON.stringify(value) } });
}

export function applyAdminSettings(settings: Array<{ settingKey: string; settingValue: string }>) {
  for (const setting of settings) {
    try {
      const parsed = JSON.parse(setting.settingValue) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const legacyRecord = parsed as Record<string, unknown>;
        if ("web-design" in legacyRecord) {
          legacyRecord["web-developer"] ??= legacyRecord["web-design"];
          delete legacyRecord["web-design"];
        }
      }
      remoteAdminSettings[setting.settingKey] = parsed;
    } catch {
      remoteAdminSettings[setting.settingKey] = setting.settingValue;
    }
  }
}

function remoteSetting<T>(key: string): T | undefined {
  return remoteAdminSettings[key] as T | undefined;
}

const defaultBrands: Record<BrandSlug, BrandConfig> = {
  arcade: arcadeConfig,
  scents: scentsConfig,
  "web-developer": webDesignConfig,
};

function readStoredCategories(): Record<BrandSlug, BrandCategory[]> {
  const emptyCategories = {
    arcade: [],
    scents: [],
    "web-developer": [],
  } satisfies Record<BrandSlug, BrandCategory[]>;

  try {
    const raw = remoteSetting<Partial<Record<BrandSlug, BrandCategory[]>>>(CATEGORY_STORAGE_KEY);
    if (!raw) return emptyCategories;

    const parsed = raw as Partial<Record<BrandSlug, BrandCategory[]>>;
    return {
      arcade: parsed.arcade ?? [],
      scents: parsed.scents ?? [],
      "web-developer": parsed["web-developer"] ?? [],
    };
  } catch {
    return emptyCategories;
  }
}

function readStoredContacts(): Record<BrandSlug, BrandConfig["contact"]> {
  const emptyContacts = {
    arcade: { email: "", phone: "", location: "" },
    scents: { email: "", phone: "", location: "" },
    "web-developer": { email: "", phone: "", location: "" },
  } satisfies Record<BrandSlug, BrandConfig["contact"]>;

  try {
    const raw =
      remoteSetting<Partial<Record<BrandSlug, BrandConfig["contact"]>>>(CONTACT_STORAGE_KEY);
    if (!raw) return emptyContacts;

    const parsed = raw as Partial<Record<BrandSlug, BrandConfig["contact"]>>;
    return {
      arcade: parsed.arcade ?? emptyContacts.arcade,
      scents: parsed.scents ?? emptyContacts.scents,
      "web-developer": parsed["web-developer"] ?? emptyContacts["web-developer"],
    };
  } catch {
    return emptyContacts;
  }
}

const defaultShippingConfig: Record<BrandSlug, BrandShippingConfig> = {
  arcade: {
    freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
    methods: DEFAULT_SHIPPING_METHODS,
  },
  scents: {
    freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
    methods: DEFAULT_SHIPPING_METHODS,
  },
  "web-developer": {
    freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
    methods: DEFAULT_SHIPPING_METHODS,
  },
};

function readStoredPaymentMethods(): Record<BrandSlug, BrandPaymentMethod[]> {
  const emptyPaymentMethods = {
    arcade: [],
    scents: [],
    "web-developer": [],
  } satisfies Record<BrandSlug, BrandPaymentMethod[]>;

  try {
    const raw = remoteSetting<BrandPaymentMethod[] | Record<BrandSlug, BrandPaymentMethod[]>>(
      PAYMENT_METHODS_STORAGE_KEY,
    );
    if (!raw) return emptyPaymentMethods;

    if (Array.isArray(raw)) {
      return {
        arcade: raw,
        scents: raw,
        "web-developer": raw,
      };
    }
    const parsed = raw as Partial<Record<BrandSlug, BrandPaymentMethod[]>>;

    return {
      arcade: Array.isArray(parsed.arcade) ? parsed.arcade : [],
      scents: Array.isArray(parsed.scents) ? parsed.scents : [],
      "web-developer": Array.isArray(parsed["web-developer"]) ? parsed["web-developer"] : [],
    };
  } catch {
    return emptyPaymentMethods;
  }
}

function readStoredShippingConfigs(): Record<BrandSlug, BrandShippingConfig> {
  try {
    const raw = remoteSetting<BrandPaymentMethod[] | Record<BrandSlug, BrandShippingConfig>>(
      SHIPPING_METHODS_STORAGE_KEY,
    );
    if (!raw) {
      return {
        arcade: { freeShippingThreshold: 0, methods: [] },
        scents: { freeShippingThreshold: 0, methods: [] },
        "web-developer": { freeShippingThreshold: 0, methods: [] },
      };
    }

    if (Array.isArray(raw)) {
      return {
        arcade: { freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD, methods: raw },
        scents: { freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD, methods: raw },
        "web-developer": { freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD, methods: raw },
      };
    }
    const parsed = raw as Record<BrandSlug, BrandShippingConfig>;
    const normalizeShippingConfig = (value: unknown): BrandShippingConfig => {
      if (Array.isArray(value)) {
        return { freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD, methods: value };
      }
      const config = value as Partial<BrandShippingConfig> | undefined;
      return config &&
        Array.isArray(config.methods) &&
        typeof config.freeShippingThreshold === "number"
        ? (config as BrandShippingConfig)
        : defaultShippingConfig["web-developer"];
    };

    return {
      arcade: normalizeShippingConfig(parsed.arcade),
      scents: normalizeShippingConfig(parsed.scents),
      "web-developer": normalizeShippingConfig(parsed["web-developer"]),
    };
  } catch {
    return {
      arcade: { freeShippingThreshold: 0, methods: [] },
      scents: { freeShippingThreshold: 0, methods: [] },
      "web-developer": { freeShippingThreshold: 0, methods: [] },
    };
  }
}

function readStoredDiscounts(): Record<BrandSlug, BrandDiscount[]> {
  const defaults = { arcade: [], scents: [], "web-developer": [] } satisfies Record<
    BrandSlug,
    BrandDiscount[]
  >;
  if (typeof window === "undefined") return defaults;
  try {
    const raw = remoteSetting<BrandDiscount[] | Partial<Record<BrandSlug, BrandDiscount[]>>>(
      DISCOUNTS_STORAGE_KEY,
    );
    if (!raw) return defaults;
    if (Array.isArray(raw)) {
      return { arcade: raw, scents: raw, "web-developer": raw };
    }
    const parsed = raw;
    return {
      arcade: Array.isArray(parsed.arcade) ? parsed.arcade : defaults.arcade,
      scents: Array.isArray(parsed.scents) ? parsed.scents : defaults.scents,
      "web-developer": Array.isArray(parsed["web-developer"])
        ? parsed["web-developer"]
        : defaults["web-developer"],
    };
  } catch {
    return defaults;
  }
}

function readStoredProductSkus(): Record<BrandSlug, BrandSku[]> {
  const defaults = { arcade: [], scents: [], "web-developer": [] } satisfies Record<
    BrandSlug,
    BrandSku[]
  >;
  try {
    const raw = remoteSetting<Partial<Record<BrandSlug, BrandSku[]>>>(PRODUCT_SKUS_STORAGE_KEY);
    if (!raw || Array.isArray(raw)) return defaults;
    return {
      arcade: Array.isArray(raw.arcade) ? raw.arcade : [],
      scents: Array.isArray(raw.scents) ? raw.scents : [],
      "web-developer": Array.isArray(raw["web-developer"]) ? raw["web-developer"] : [],
    };
  } catch {
    return defaults;
  }
}

const initialBrandState = (): Record<BrandSlug, BrandConfig> => {
  const storedCategories = readStoredCategories();
  const storedContacts = readStoredContacts();
  const storedPaymentMethods = readStoredPaymentMethods();
  const storedShippingConfigs = readStoredShippingConfigs();
  const storedDiscounts = readStoredDiscounts();
  const storedProductSkus = readStoredProductSkus();

  return {
    arcade: {
      ...defaultBrands.arcade,
      categories: storedCategories.arcade,
      contact: storedContacts.arcade,
      payments: storedPaymentMethods.arcade
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods.arcade,
      shipping: storedShippingConfigs.arcade,
      discounts: storedDiscounts.arcade,
      productSkus: storedProductSkus.arcade,
    },
    scents: {
      ...defaultBrands.scents,
      categories: storedCategories.scents,
      contact: storedContacts.scents,
      payments: storedPaymentMethods.scents
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods.scents,
      shipping: storedShippingConfigs.scents,
      discounts: storedDiscounts.scents,
      productSkus: storedProductSkus.scents,
    },
    "web-developer": {
      ...defaultBrands["web-developer"],
      categories: storedCategories["web-developer"],
      contact: storedContacts["web-developer"],
      payments: storedPaymentMethods["web-developer"]
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods["web-developer"],
      shipping: storedShippingConfigs["web-developer"],
      discounts: storedDiscounts["web-developer"],
      productSkus: storedProductSkus["web-developer"],
    },
  };
};

export function refreshBrandData() {
  const storedCategories = readStoredCategories();
  const storedContacts = readStoredContacts();
  const storedPaymentMethods = readStoredPaymentMethods();
  const storedShippingConfigs = readStoredShippingConfigs();
  const storedDiscounts = readStoredDiscounts();
  const storedProductSkus = readStoredProductSkus();

  brands = {
    arcade: {
      ...defaultBrands.arcade,
      categories: storedCategories.arcade,
      contact: storedContacts.arcade,
      payments: storedPaymentMethods.arcade
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods.arcade,
      shipping: storedShippingConfigs.arcade,
      discounts: storedDiscounts.arcade,
      productSkus: storedProductSkus.arcade,
    },
    scents: {
      ...defaultBrands.scents,
      categories: storedCategories.scents,
      contact: storedContacts.scents,
      payments: storedPaymentMethods.scents
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods.scents,
      shipping: storedShippingConfigs.scents,
      discounts: storedDiscounts.scents,
      productSkus: storedProductSkus.scents,
    },
    "web-developer": {
      ...defaultBrands["web-developer"],
      categories: storedCategories["web-developer"],
      contact: storedContacts["web-developer"],
      payments: storedPaymentMethods["web-developer"]
        .filter((method) => method.enabled)
        .map((method) => method.name),
      paymentMethods: storedPaymentMethods["web-developer"],
      shipping: storedShippingConfigs["web-developer"],
      discounts: storedDiscounts["web-developer"],
      productSkus: storedProductSkus["web-developer"],
    },
  };

  brandList = Object.values(brands);
  return brands;
}

export function setBrandPaymentMethods(slug: BrandSlug, methods: BrandPaymentMethod[]) {
  const current = readStoredPaymentMethods();
  const next = {
    arcade: current.arcade,
    scents: current.scents,
    "web-developer": current["web-developer"],
  };

  next[slug] = methods;

  persistAdminSetting(PAYMENT_METHODS_STORAGE_KEY, next);

  const fresh = refreshBrandData();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lrg-brand-data-updated"));
  }
  return fresh;
}

export function setBrandShippingConfig(slug: BrandSlug, shippingConfig: BrandShippingConfig) {
  const current = readStoredShippingConfigs();
  const next = {
    arcade: current.arcade,
    scents: current.scents,
    "web-developer": current["web-developer"],
  };

  next[slug] = shippingConfig;

  persistAdminSetting(SHIPPING_METHODS_STORAGE_KEY, next);

  const fresh = refreshBrandData();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lrg-brand-data-updated"));
  }
  return fresh;
}

export function setBrandDiscounts(slug: BrandSlug, discounts: BrandDiscount[]) {
  const current = readStoredDiscounts();
  const next = { ...current, [slug]: discounts };
  persistAdminSetting(DISCOUNTS_STORAGE_KEY, next);
  const fresh = refreshBrandData();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("lrg-brand-data-updated"));
  return fresh;
}

export function setBrandProductSkus(slug: BrandSlug, skus: BrandSku[]) {
  const current = readStoredProductSkus();
  const next = { ...current, [slug]: skus };
  persistAdminSetting(PRODUCT_SKUS_STORAGE_KEY, next);
  const fresh = refreshBrandData();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("lrg-brand-data-updated"));
  return fresh;
}

export let brands: Record<BrandSlug, BrandConfig> = initialBrandState();
export let brandList: BrandConfig[] = Object.values(brands);
export const storeShopListing = { slug: "store-shop" as const, name: "LRG Store Shop" };
export const getStoreNavigation = () => brandList;

const defaultStoreShopContact: StoreShopContact = {
  email: { text: "", href: "", logo: "" },
  phone: { text: "", href: "", logo: "" },
  location: { text: "", href: "", logo: "" },
  socials: {
    instagram: { text: "", href: "", logo: "" },
    whatsapp: { text: "", href: "", logo: "" },
    tiktok: { text: "", href: "", logo: "" },
    facebook: { text: "", href: "", logo: "" },
    trustpilot: { text: "", href: "", logo: "" },
    google: { text: "", href: "", logo: "" },
  },
};

function normalizeStoreShopContact(raw: unknown): StoreShopContact {
  const value = (raw ?? {}) as Partial<StoreShopContact> & Record<string, unknown>;
  const normalizeItem = (key: keyof StoreShopContact, fallback: StoreShopContactItem) => {
    const item = value[key];
    if (typeof item === "string") return { ...fallback, text: item };
    return { ...fallback, ...((item as Partial<StoreShopContactItem>) ?? {}) };
  };
  return {
    email: normalizeItem("email", defaultStoreShopContact.email),
    phone: normalizeItem("phone", defaultStoreShopContact.phone),
    location: normalizeItem("location", defaultStoreShopContact.location),
    socials: {
      ...defaultStoreShopContact.socials,
      ...((value.socials as Partial<StoreShopContact["socials"]>) ?? {}),
      ...(value.socials && typeof value.socials === "object" && "review" in value.socials
        ? { trustpilot: (value.socials as { review: StoreShopContactItem }).review }
        : {}),
    },
  };
}

export function getStoreShopContact() {
  if (typeof window === "undefined") return defaultStoreShopContact;
  try {
    const raw = remoteSetting<unknown>(STORE_SHOP_CONTACT_STORAGE_KEY);
    return raw ? normalizeStoreShopContact(raw) : defaultStoreShopContact;
  } catch {
    return defaultStoreShopContact;
  }
}

export function setStoreShopContact(contact: Partial<StoreShopContact>) {
  const current = getStoreShopContact();
  const next = {
    ...current,
    ...contact,
    socials: { ...current.socials, ...(contact.socials ?? {}) },
  };
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lrg-brand-data-updated"));
  }
  persistAdminSetting(STORE_SHOP_CONTACT_STORAGE_KEY, next);
  return next;
}

export function getBrandContactPresentation(slug: BrandSlug): BrandContactPresentation {
  const brand = brands[slug];
  const fallback: BrandContactPresentation = {
    email: {
      text: brand.contact.email,
      href: brand.contact.email ? `mailto:${brand.contact.email}` : "",
      logo: "",
    },
    phone: {
      text: brand.contact.phone,
      href: brand.contact.phone ? `tel:${brand.contact.phone}` : "",
      logo: "",
    },
    location: {
      text: brand.contact.location,
      href: brand.contact.location
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(brand.contact.location)}`
        : "",
      logo: "",
    },
    socials: {
      instagram: {
        text: "Instagram",
        href:
          brand.social.find((item) => item.label.toLowerCase().includes("instagram"))?.href ?? "",
        logo: "",
      },
      whatsapp: {
        text: "WhatsApp",
        href:
          brand.social.find((item) => item.label.toLowerCase().includes("whatsapp"))?.href ?? "",
        logo: "",
      },
      tiktok: {
        text: "TikTok",
        href: brand.social.find((item) => item.label.toLowerCase().includes("tiktok"))?.href ?? "",
        logo: "",
      },
      facebook: {
        text: "Facebook",
        href:
          brand.social.find((item) => item.label.toLowerCase().includes("facebook"))?.href ?? "",
        logo: "",
      },
      trustpilot: {
        text: "Trustpilot",
        href: "",
        logo: "",
      },
      google: { text: "Google", href: "", logo: "" },
    },
  };
  if (typeof window === "undefined") return fallback;
  try {
    const stored = JSON.parse(
      JSON.stringify(
        remoteSetting<Record<string, Partial<BrandContactPresentation>>>(
          BRAND_PRESENTATION_STORAGE_KEY,
        ) ?? {},
      ),
    ) as Record<string, Partial<BrandContactPresentation>>;
    return {
      ...fallback,
      ...(stored[slug] ?? {}),
      socials: { ...fallback.socials, ...(stored[slug]?.socials ?? {}) },
    };
  } catch {
    return fallback;
  }
}

export function setBrandContactPresentation(
  slug: BrandSlug,
  presentation: Partial<BrandContactPresentation>,
) {
  if (typeof window === "undefined") return getBrandContactPresentation(slug);
  const stored =
    remoteSetting<Record<string, BrandContactPresentation>>(BRAND_PRESENTATION_STORAGE_KEY) ?? {};
  const current = getBrandContactPresentation(slug);
  const next = {
    ...current,
    ...presentation,
    socials: { ...current.socials, ...(presentation.socials ?? {}) },
  };
  persistAdminSetting(BRAND_PRESENTATION_STORAGE_KEY, { ...stored, [slug]: next });
  window.dispatchEvent(new Event("lrg-brand-data-updated"));
  return next;
}

export function getStoreShopCategories() {
  return brandList.flatMap((brand) =>
    brand.categories.map((category) => ({
      ...category,
      brandSlug: brand.slug,
      brandName: brand.name,
    })),
  );
}

export async function setBrandCategories(slug: BrandSlug, categories: BrandCategory[]) {
  const next = {
    arcade: readStoredCategories().arcade,
    scents: readStoredCategories().scents,
    "web-developer": readStoredCategories()["web-developer"],
  };

  next[slug] = categories;

  const saved = await persistAdminSetting(CATEGORY_STORAGE_KEY, next);
  if (!saved) throw new Error("No se pudieron guardar las categorías en la base de datos.");

  const fresh = refreshBrandData();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lrg-brand-data-updated"));
  }
  return fresh;
}

export function setBrandContact(slug: BrandSlug, contact: Partial<BrandConfig["contact"]>) {
  const current = readStoredContacts();
  const next = {
    arcade: { ...current.arcade },
    scents: { ...current.scents },
    "web-developer": { ...current["web-developer"] },
  };

  next[slug] = { ...next[slug], ...contact };

  persistAdminSetting(CONTACT_STORAGE_KEY, next);

  const fresh = refreshBrandData();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lrg-brand-data-updated"));
  }
  return fresh;
}

export function isBrandSlug(value: string): value is BrandSlug {
  return value in brands;
}

export function getBrand(slug: string): BrandConfig | undefined {
  const fresh = refreshBrandData();
  const normalizedSlug = slug === "web-design" ? "web-developer" : slug;
  return isBrandSlug(normalizedSlug) ? fresh[normalizedSlug] : undefined;
}

export type {
  BrandConfig,
  BrandCategory,
  BrandSubcategory,
  BrandContactPresentation,
  BrandDiscount,
  BrandSku,
  BrandPaymentMethod,
  BrandShippingConfig,
  BrandSlug,
  StoreShopContact,
  StoreShopContactItem,
} from "./types";
