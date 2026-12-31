import type { BrandCategory, BrandSubcategory } from "@/config/brands/types";
import type { Product } from "@/data/products";
import type { SortOption } from "./product-filters";

export function formatDeliveryTime(product: Product): string {
  const deliveryUnit = product.deliveryUnit ?? "inmediata";
  const deliveryAmount = product.deliveryAmount ?? 0;

  if (deliveryUnit === "inmediata") return "Entrega inmediata";
  if (deliveryUnit === "horas" && deliveryAmount) {
    return `Entrega en ${deliveryAmount} horas`;
  }
  if (deliveryUnit === "dias" && deliveryAmount) {
    return `Entrega en ${deliveryAmount} días`;
  }
  return "Entrega inmediata";
}

export function buildDeliveryOptions(products: Product[]): string[] {
  const immediate = products.some(
    (product) => (product.deliveryUnit ?? "inmediata") === "inmediata",
  );
  const grouped = new Map<"horas" | "dias", number[]>();

  products.forEach((product) => {
    const unit = product.deliveryUnit;
    const amount = product.deliveryAmount;
    if ((unit === "horas" || unit === "dias") && amount) {
      grouped.set(unit, [...(grouped.get(unit) ?? []), amount]);
    }
  });

  return [
    ...(immediate ? ["Entrega inmediata"] : []),
    ...(["dias", "horas"] as const).flatMap((unit) => {
      const values = Array.from(new Set(grouped.get(unit) ?? [])).sort((a, b) => a - b);
      if (values.length === 0) return [];
      const unitLabel = unit === "dias" ? "días" : "horas";
      const minimum = values[0] ?? 0;
      const maximum = values[values.length - 1] ?? minimum;
      return [
        minimum === maximum
          ? `Entrega en ${minimum} ${unitLabel}`
          : `Entrega entre ${minimum} ${unitLabel} y ${maximum} ${unitLabel}`,
      ];
    }),
  ];
}

export function matchesDeliveryOption(product: Product, option: string): boolean {
  if (option === "Entrega inmediata") return formatDeliveryTime(product) === option;
  const match = option.match(/Entrega entre (\d+) (días|horas) y (\d+) \2/);
  if (match) {
    const unit = match[2] === "días" ? "dias" : "horas";
    const minimum = Number(match[1]);
    const maximum = Number(match[3]);
    return (
      product.deliveryUnit === unit &&
      product.deliveryAmount !== undefined &&
      product.deliveryAmount >= minimum &&
      product.deliveryAmount <= maximum
    );
  }
  return formatDeliveryTime(product) === option;
}

export const sortLabels: Record<SortOption, string> = {
  "precio-asc": "Precio: menor a mayor",
  "precio-desc": "Precio: mayor a menor",
  "descuento-asc": "Precio con descuento: menor a mayor",
  "descuento-desc": "Precio con descuento: mayor a menor",
  "nombre-asc": "Nombre: A-Z",
  "nombre-desc": "Nombre: Z-A",
  "agregado-asc": "Producto agregado: Antiguo a nuevo",
  "agregado-desc": "Producto agregado: Nuevo a antiguo",
};

function slugifyCategoryName(value: string): string {
  return (
    value
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "categoria"
  );
}

function ensureUniqueCategoryKeys(categories: BrandCategory[]): BrandCategory[] {
  const used = new Set<string>();

  const assignUniqueSlug = (baseSlug: string, fallbackName: string): string => {
    const base = (baseSlug || slugifyCategoryName(fallbackName)).trim();
    if (!base) return "categoria";

    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    used.add(candidate);
    return candidate;
  };

  const remapSubcategories = (items: BrandSubcategory[] = []): BrandSubcategory[] => {
    const itemKeys = new Set<string>();
    return items.map((item) => {
      const base = item.slug || slugifyCategoryName(item.name);
      let candidate = base;
      let suffix = 2;
      while (itemKeys.has(candidate)) {
        candidate = `${base}-${suffix}`;
        suffix += 1;
      }
      itemKeys.add(candidate);

      return {
        ...item,
        slug: candidate,
        children: remapSubcategories(item.children ?? []),
      };
    });
  };

  return categories.map((category) => ({
    ...category,
    slug: assignUniqueSlug(category.slug, category.name),
    subcategories: remapSubcategories(category.subcategories ?? []),
  }));
}

export function mergeBrandCategories(categories: BrandCategory[]): BrandCategory[] {
  const merged = new Map<string, BrandCategory>();
  const normalized = ensureUniqueCategoryKeys(categories);

  const mergeSubcategories = (
    current: BrandSubcategory[] = [],
    incoming: BrandSubcategory[] = [],
  ): BrandSubcategory[] => {
    const result = new Map<string, BrandSubcategory>();
    [...current, ...incoming].forEach((subcategory) => {
      const previous = result.get(subcategory.slug);
      result.set(subcategory.slug, {
        ...(previous ?? subcategory),
        ...subcategory,
        ...(previous || subcategory.children
          ? { children: mergeSubcategories(previous?.children, subcategory.children) }
          : {}),
      });
    });
    return Array.from(result.values());
  };

  normalized.forEach((category) => {
    const previous = merged.get(category.slug);
    merged.set(category.slug, {
      ...(previous ?? category),
      ...category,
      ...(previous || category.subcategories
        ? {
            subcategories: mergeSubcategories(previous?.subcategories, category.subcategories),
          }
        : {}),
    });
  });

  return Array.from(merged.values());
}

export function filterCategoriesByProducts(
  categories: BrandCategory[],
  products: Product[],
): BrandCategory[] {
  const productValues = new Set(
    products.flatMap((product) =>
      [product.category, product.subcategory, ...(product.subcategoryPath ?? [])]
        .filter(Boolean)
        .map(normalizeCategoryValue),
    ),
  );
  const matches = (...values: string[]) =>
    values.some((value) => productValues.has(normalizeCategoryValue(value)));

  const filterSubcategories = (items: BrandSubcategory[]): BrandSubcategory[] =>
    items.flatMap((item) => {
      const children = filterSubcategories(item.children ?? []);
      return matches(item.slug, item.name) || children.length
        ? [{ ...item, ...(children.length ? { children } : {}) }]
        : [];
    });

  return categories.flatMap((category) => {
    const subcategories = filterSubcategories(category.subcategories ?? []);
    return matches(category.slug, category.name) || subcategories.length
      ? [{ ...category, ...(subcategories.length ? { subcategories } : {}) }]
      : [];
  });
}

function normalizeCategoryValue(value: string) {
  return value
    .replace(/^root-/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function matchesProductCategorySelection(product: Product, selectedValues: Set<string>) {
  if (!selectedValues.size) return true;
  const productValues = [
    product.category,
    product.subcategory,
    ...(product.subcategoryPath ?? []),
  ].filter((value): value is string => Boolean(value));

  return productValues.some((value) => {
    return categoryAliases(value).some((alias) => selectedValues.has(alias));
  });
}

function categoryAliases(value: string) {
  return [value, value.replace(/^root-/, ""), normalizeCategoryValue(value)];
}

export function getCategoryFilterValues(
  categories: BrandCategory[],
  selectedSlugs: string[],
): Set<string> {
  const descendants = new Map<string, string[]>();
  const aliases = (...values: string[]) => Array.from(new Set(values.flatMap(categoryAliases)));

  const collect = (slug: string, name: string, children: BrandSubcategory[] = []): string[] => {
    const values = children.flatMap((child) => [
      ...aliases(child.slug, child.name),
      ...collect(child.slug, child.name, child.children ?? []),
    ]);
    descendants.set(
      slug,
      values.flatMap((value) => aliases(value)),
    );
    return values;
  };

  categories.forEach((category) => collect(category.slug, category.name, category.subcategories));

  return new Set(
    selectedSlugs.flatMap((slug) => [...aliases(slug), ...(descendants.get(slug) ?? [])]),
  );
}
