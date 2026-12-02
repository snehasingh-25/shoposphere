import { ANIME_FRAMES_CATEGORY_SLUG } from "./animeFrameBundle.js";

/** Shop categories kept for catalog wiring but hidden from home / category browse UI. */
const HIDDEN_BROWSE_SLUGS = new Set([ANIME_FRAMES_CATEGORY_SLUG, "frames"]);

const HIDDEN_BROWSE_NAMES = new Set(["anime frames", "anime frame", "frames"]);

export function isHiddenFromShopBrowse(category) {
  if (!category) return false;
  const slug = String(category.slug || "").toLowerCase().trim();
  const name = String(category.name || "").toLowerCase().trim();
  if (HIDDEN_BROWSE_SLUGS.has(slug)) return true;
  if (HIDDEN_BROWSE_NAMES.has(name)) return true;
  return false;
}

export function filterBrowsableShopCategories(categories = []) {
  return categories.filter((c) => !isHiddenFromShopBrowse(c));
}