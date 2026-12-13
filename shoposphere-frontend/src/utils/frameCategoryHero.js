import { isGlowInDarkCategory } from "./glowDarkTheme";
import {
  GLOW_IN_DARK_BANNER_DESKTOP,
  GLOW_IN_DARK_BANNER_MOBILE,
} from "../constants/glowInDarkBanners";

const LAYERED_3D_BANNER_MOBILE = "/banners/3d-layered-wall-art-mobile.png";
const LAYERED_3D_BANNER_DESKTOP = "/banners/3d-layered-wall-art-desktop.png";

/** Bottom-of-page promo on 3D Layered category (replaces customize banner). */
export const LAYERED_3D_EXPLORE_PROMO_BANNER = "/banners/3d-layered-explore-promo.png";

const MAGIC_JEWELLERY_BANNER_MOBILE = "/banners/magic-jewellery-mobile.png";
const MAGIC_JEWELLERY_BANNER_DESKTOP = "/banners/magic-jewellery-desktop.png";

const LAYERED_3D_SLUGS = new Set([
  "3d-layered",
  "3d-layered-wall-art",
  "3d-layered-wall-art-frames",
  "layered-wall-art",
  "3d-layered-frames",
  "3d-wall-art",
  "3d-wall-art-frames",
  "layered-3d-wall-art",
  "3d-layered-art",
]);

const MAGIC_JEWELLERY_SLUGS = new Set([
  "magic-jewellery",
  "magic-jewelry",
  "magic-jewellery-pendants",
  "secret-reveal-pendants",
]);

export function isMagicJewelleryCategory(parent) {
  if (!parent) return false;
  const slug = String(parent.slug || "").toLowerCase().trim();
  const name = String(parent.name || "").toLowerCase().trim();
  if (MAGIC_JEWELLERY_SLUGS.has(slug)) return true;
  if (slug.includes("magic") && (slug.includes("jewel") || slug.includes("jewellery"))) return true;
  if (name.includes("magic") && (name.includes("jewel") || name.includes("jewellery"))) return true;
  return false;
}

/** True when product is linked to Magic Jewellery (customize flow hides A4/A3 size picker). */
export function productBelongsToMagicJewellery(product) {
  if (!product) return false;
  const buckets = [];
  if (Array.isArray(product.categories)) {
    for (const row of product.categories) {
      buckets.push(row?.category || row);
    }
  }
  if (product.category) buckets.push(product.category);
  if (buckets.some((cat) => cat && isMagicJewelleryCategory(cat))) return true;
  const series = String(product.animeSeries || "").toLowerCase();
  if (series.includes("magic") && (series.includes("jewel") || series.includes("jewellery"))) return true;
  return false;
}

export function is3dLayeredWallArtCategory(parent) {
  if (!parent) return false;
  const slug = String(parent.slug || "").toLowerCase().trim();
  const name = String(parent.name || "").toLowerCase().trim();
  if (LAYERED_3D_SLUGS.has(slug)) return true;
  if (slug.includes("3d") && slug.includes("layered")) return true;
  if (slug.includes("3d") && slug.includes("wall")) return true;
  if (name.includes("3d") && name.includes("layered")) return true;
  if (name.includes("3d") && name.includes("wall art")) return true;
  if (name.includes("3d layered wall art")) return true;
  return false;
}

/**
 * @returns {{ mobileSrc: string, desktopSrc: string, label: string } | null}
 */
export function getFrameCategoryHeroBanners(parent) {
  if (isGlowInDarkCategory(parent)) {
    return {
      mobileSrc: GLOW_IN_DARK_BANNER_MOBILE,
      desktopSrc: GLOW_IN_DARK_BANNER_DESKTOP,
      label: "Glow in the Dark Frames",
    };
  }
  if (is3dLayeredWallArtCategory(parent)) {
    return {
      mobileSrc: LAYERED_3D_BANNER_MOBILE,
      desktopSrc: LAYERED_3D_BANNER_DESKTOP,
      label: "3D Layered Wall Art",
    };
  }
  if (isMagicJewelleryCategory(parent)) {
    return {
      mobileSrc: MAGIC_JEWELLERY_BANNER_MOBILE,
      desktopSrc: MAGIC_JEWELLERY_BANNER_DESKTOP,
      label: "Magic Jewellery",
    };
  }
  return null;
}

/** Same rules as {@link getFrameCategoryHeroBanners} using URL slug before category API loads. */
export function getCategoryHeroBannersBySlug(slug) {
  const normalized = String(slug || "")
    .toLowerCase()
    .trim();
  if (!normalized) return null;
  return getFrameCategoryHeroBanners({ slug: normalized, name: "" });
}

export function categorySlugHasStaticHero(slug) {
  return Boolean(getCategoryHeroBannersBySlug(slug));
}

/** Shop + frames category pages */
export const getCategoryHeroBanners = getFrameCategoryHeroBanners;

/** Listing routes that show the customize promo above reviews (not /customize). */
export function isAnimeFramesShopRoute(pathname) {
  if (!pathname?.startsWith("/anime-frames")) return false;
  if (pathname === "/anime-frames/customize" || pathname.startsWith("/anime-frames/customize/")) {
    return false;
  }
  return true;
}

/** `/anime-frames/:magic-jewellery-slug` (and sub-routes). */
export function isMagicJewelleryFramesRoute(pathname) {
  if (!pathname?.startsWith("/anime-frames/")) return false;
  const categorySlug = pathname.split("/").filter(Boolean)[1];
  if (!categorySlug || categorySlug === "customize") return false;
  return isMagicJewelleryCategory({ slug: categorySlug, name: "" });
}

/** `/anime-frames/:3d-layered-slug` (and sub-routes). */
export function is3dLayeredWallArtFramesRoute(pathname) {
  if (!pathname?.startsWith("/anime-frames/")) return false;
  const categorySlug = pathname.split("/").filter(Boolean)[1];
  if (!categorySlug || categorySlug === "customize") return false;
  return is3dLayeredWallArtCategory({ slug: categorySlug, name: "" });
}