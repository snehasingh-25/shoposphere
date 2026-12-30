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

const GLOW_SLUGS = new Set([
  "glow",
  "glow-in-dark",
  "glow-in-the-dark",
  "glow-and-dark",
  "glow-and-dark-frames",
  "glow-in-dark-frames",
]);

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

function isGlowInDarkBrowseCategory(c) {
  const slug = String(c?.slug || "").toLowerCase().trim();
  const name = String(c?.name || "").toLowerCase().trim();
  if (GLOW_SLUGS.has(slug)) return true;
  if (slug.includes("glow") && slug.includes("dark")) return true;
  if (name.includes("glow") && name.includes("dark")) return true;
  return false;
}

function is3dLayeredWallArtBrowseCategory(c) {
  const slug = String(c?.slug || "").toLowerCase().trim();
  const name = String(c?.name || "").toLowerCase().trim();
  if (LAYERED_3D_SLUGS.has(slug)) return true;
  if (slug.includes("3d") && slug.includes("layered")) return true;
  if (slug.includes("3d") && slug.includes("wall")) return true;
  if (name.includes("3d") && name.includes("layered")) return true;
  if (name.includes("3d") && name.includes("wall art")) return true;
  return false;
}

function isMagicJewelleryBrowseCategory(c) {
  const slug = String(c?.slug || "").toLowerCase().trim();
  const name = String(c?.name || "").toLowerCase().trim();
  if (MAGIC_JEWELLERY_SLUGS.has(slug)) return true;
  if (slug.includes("magic") && (slug.includes("jewel") || slug.includes("jewellery"))) return true;
  if (name.includes("magic") && (name.includes("jewel") || name.includes("jewellery"))) return true;
  return false;
}

function isUnisexTeeBrowseCategory(c) {
  const slug = String(c?.slug || "").toLowerCase().trim();
  const name = String(c?.name || "").toLowerCase().trim();
  if (slug === "unisex-tee" || slug === "unisex-tees" || slug === "unisex-t-shirt") return true;
  if (slug.includes("unisex") && (slug.includes("tee") || slug.includes("t-shirt"))) return true;
  if (name.includes("unisex") && (name.includes("tee") || name.includes("t-shirt") || name.includes("t shirt")))
    return true;
  return false;
}

/** Fixed storefront order for featured categories; others follow `order` then name. */
const BROWSE_CATEGORY_MATCHERS = [
  isGlowInDarkBrowseCategory,
  is3dLayeredWallArtBrowseCategory,
  isMagicJewelleryBrowseCategory,
  isUnisexTeeBrowseCategory,
];

export function browseCategorySortRank(category) {
  for (let i = 0; i < BROWSE_CATEGORY_MATCHERS.length; i++) {
    if (BROWSE_CATEGORY_MATCHERS[i](category)) return i;
  }
  return null;
}

/** One row per slug when shop DB rows overlap virtual browse rows (100000 + animeCategory.id). */
export function dedupeCategoriesBySlug(categories = []) {
  const bySlug = new Map();
  const score = (cat) => {
    let s = 0;
    if (cat?.animeCategoryId != null) s += 8;
    if (Array.isArray(cat?.children) && cat.children.length > 0) s += 4;
    if (cat?.isAnimeCategory) s += 2;
    if (Number(cat?.id) >= 100000) s += 1;
    return s;
  };

  for (const c of categories || []) {
    const slug = String(c?.slug || "").toLowerCase().trim();
    if (!slug) continue;
    const prev = bySlug.get(slug);
    if (!prev || score(c) > score(prev)) {
      let winner = c;
      if (
        (!Array.isArray(winner.children) || winner.children.length === 0) &&
        Array.isArray(prev?.children) &&
        prev.children.length > 0
      ) {
        winner = { ...c, children: prev.children };
      }
      bySlug.set(slug, winner);
    } else if (
      prev &&
      (!Array.isArray(prev.children) || prev.children.length === 0) &&
      Array.isArray(c.children) &&
      c.children.length > 0
    ) {
      bySlug.set(slug, { ...prev, children: c.children });
    }
  }
  return [...bySlug.values()];
}

export function sortBrowsableCategories(categories = []) {
  const list = Array.isArray(categories) ? [...categories] : [];
  return list.sort((a, b) => {
    const ra = browseCategorySortRank(a);
    const rb = browseCategorySortRank(b);
    if (ra != null && rb != null) return ra - rb;
    if (ra != null) return -1;
    if (rb != null) return 1;
    const oa = Number(a?.order) || 0;
    const ob = Number(b?.order) || 0;
    if (oa !== ob) return oa - ob;
    return String(a?.name || "").localeCompare(String(b?.name || ""), undefined, { sensitivity: "base" });
  });
}