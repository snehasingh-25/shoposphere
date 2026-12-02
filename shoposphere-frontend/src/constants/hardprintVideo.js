/**
 * Hang tutorial MP4s on the storefront host (real files, not SPA HTML).
 */
const DEFAULT_HARDPRINT_VIDEO_URLS = [
  "/videos/descko%2005.mp4",
  "/videos/descko%2009.mp4",
  "/videos/descko%2001.mp4",
  "/videos/descko%2002.mp4",
];

function parseHardprintVideoUrls() {
  const multi = import.meta.env.VITE_HARDPRINT_VIDEO_URLS;
  if (multi) {
    try {
      const parsed = JSON.parse(multi);
      if (Array.isArray(parsed) && parsed.length) return parsed.map(String);
    } catch {
      const split = String(multi)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length) return split;
    }
  }
  const single = import.meta.env.VITE_HARDPRINT_VIDEO_URL;
  if (single) return [String(single)];
  return DEFAULT_HARDPRINT_VIDEO_URLS;
}

export const HARDPRINT_VIDEO_URLS = parseHardprintVideoUrls();

export const HARDPRINT_VIDEO_OPTIONS = HARDPRINT_VIDEO_URLS.map((url, index) => {
  const match = url.match(/descko[^\d]*(\d+)/i);
  const code = match?.[1] || String(index + 1).padStart(2, "0");
  return { value: url, label: `Hang tutorial ${code}` };
});

export const DEFAULT_HARDPRINT_VIDEO_URL = HARDPRINT_VIDEO_URLS[0];

/** @deprecated use product-specific URL or HARDPRINT_VIDEO_URLS */
export const HARDPRINT_VIDEO_URL = DEFAULT_HARDPRINT_VIDEO_URL;

export const HARDPRINT_VIDEO_TITLE = "How to hang the frame";

const STOREFRONT_ORIGIN =
  import.meta.env.VITE_PUBLIC_SITE_ORIGIN?.replace(/\/$/, "") ||
  (import.meta.env.DEV ? "https://descko.in" : "");

/** Absolute src for <video> — local dev loads clips from the live storefront. */
export function resolveHardprintVideoSrc(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (STOREFRONT_ORIGIN) {
    return `${STOREFRONT_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
  }
  return path;
}

export function getProductHardprintVideoPath(product) {
  const stored = product?.hardprintVideoUrl;
  if (stored) return stored;
  return DEFAULT_HARDPRINT_VIDEO_URL;
}

export function getProductHardprintVideoSrc(product) {
  return resolveHardprintVideoSrc(getProductHardprintVideoPath(product));
}