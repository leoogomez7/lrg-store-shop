import { cn } from "@/lib/utils";
import arcadeLogo from "@/assets/logo-arcade.png";
import scentsLogo from "@/assets/logo-scents.png";
import storeShopLogo from "@/assets/logo.png";
import webDeveloperLogo from "@/assets/logo-web-developer.png";

function getBrandImage(brandSlug?: string) {
  if (brandSlug) {
    if (brandSlug === "store" || brandSlug === "store-shop" || brandSlug === "lrg-store-shop")
      return storeShopLogo;
    if (brandSlug === "arcade") return arcadeLogo;
    if (brandSlug === "web-developer" || brandSlug === "web-design") return webDeveloperLogo;
    if (brandSlug === "scents") return scentsLogo;
  }
  return storeShopLogo;
}

export function BrandMark({
  className,
  compact = false,
  label,
  brandSlug,
}: {
  className?: string;
  compact?: boolean;
  label?: string;
  brandSlug?: string;
}) {
  const resolvedSrc = getBrandImage(brandSlug);

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-9 place-items-center rounded-xl overflow-hidden">
        <img
          src={resolvedSrc}
          alt={label ?? "LRG Store Shop"}
          className={cn(
            "w-9 h-9 object-contain",
            compact ? "w-7 h-7" : "w-9 h-9",
            brandSlug === "scents" && "scale-[1.35]",
          )}
        />
        <span className="absolute inset-0 rounded-xl bg-foreground/0 transition-colors" />
      </span>
      {!compact && (
        <span className="font-display text-base leading-none font-semibold tracking-tight">
          {label ?? (
            <>
              LRG <span className="text-muted-foreground">Store Shop</span>
            </>
          )}
        </span>
      )}
    </span>
  );
}
