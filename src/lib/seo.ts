export const SITE_URL = "https://lrg-store-shop.vercel.app";
export const WEB_DEVELOPER_URL = "https://lrg-web-developer.vercel.app";

export function canonicalUrl(path: string) {
  return new URL(path, SITE_URL).toString();
}
