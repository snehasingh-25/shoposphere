import { isMagicJewelleryCategory, is3dLayeredWallArtCategory, productBelongsToMagicJewellery } from "./frameCategoryHero";
import { isGlowInDarkCategory } from "./glowDarkTheme";
import { isCustomizeYourOwnFrameProduct } from "./customFrameProduct";

const INTERNAL_FRAME_SLUGS = new Set(["anime-frames", "frames", "anime-frame"]);

const MAGIC_SERIES_KEYS = new Set(["pendant", "pendants", "necklace", "necklaces", "jewellery", "jewelry"]);

export function getProductShopCategorySlugs(product) {
  const out = [];
  for (const row of product?.categories || []) {
    const c = row?.category || row;
    const slug = String(c?.slug || "").toLowerCase().trim();
    if (slug) out.push(slug);
  }
  return out;
}

function seriesKey(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
}

function productAnimeSeriesKey(product) {
  return seriesKey(product?.animeSeries || product?.series || "");
}

export function isMagicJewellerySeriesProduct(product) {
  if (!product) return false;
  if (productBelongsToMagicJewellery(product)) return true;
  const series = productAnimeSeriesKey(product);
  if (MAGIC_SERIES_KEYS.has(series)) return true;
  return getProductShopCategorySlugs(product).some((s) => isMagicJewelleryCategory({ slug: s }));
}

function browseSlugFamily(slug) {
  if (isMagicJewelleryCategory({ slug })) return "magic-jewellery";
  if (isGlowInDarkCategory({ slug })) return "glow-in-dark";
  if (is3dLayeredWallArtCategory({ slug })) return "3d-layered";
  return slug;
}

function matchesAnimeSubcategory(product, subName, subSlug) {
  const series = productAnimeSeriesKey(product);
  if (!series) return false;
  const nameKey = seriesKey(subName);
  const slugKey = seriesKey(subSlug);
  if (nameKey && series === nameKey) return true;
  if (slugKey && series === slugKey) return true;
  return false;
}

function shouldShowCustomizeOnParent(mainParent) {
  if (!mainParent) return false;
  if (isMagicJewelleryCategory(mainParent)) return false;
  if (isGlowInDarkCategory(mainParent)) return true;
  if (is3dLayeredWallArtCategory(mainParent)) return true;
  if (mainParent.type === "anime") return true;
  return Boolean(mainParent.slug);
}

/**
 * Strict frame browse filtering: shop category slugs and animeSeries (sub category name), not keywords/name fuzzy match.
 */
export function filterFrameBrowseProducts(
  products,
  mainParent,
  { selectedSubSlug = "", selectedSubName = "" } = {}
) {
  if (!mainParent) return products;

  const parentSlug = String(mainParent.slug || "").toLowerCase().trim();
  const children = mainParent.children || [];
  const allowedShopSlugs = new Set(
    [parentSlug, ...children.map((c) => String(c.slug || "").toLowerCase().trim())].filter(Boolean)
  );
  const parentFamily = browseSlugFamily(parentSlug);

  return products.filter((p) => {
    if (isCustomizeYourOwnFrameProduct(p)) {
      return shouldShowCustomizeOnParent(mainParent);
    }

    const shopSlugs = getProductShopCategorySlugs(p);
    const explicitBrowseSlugs = shopSlugs.filter((s) => !INTERNAL_FRAME_SLUGS.has(s));

    if (explicitBrowseSlugs.length > 0) {
      return explicitBrowseSlugs.some((s) => allowedShopSlugs.has(s));
    }

    const magicProduct = isMagicJewellerySeriesProduct(p);
    if (magicProduct && parentFamily !== "magic-jewellery") {
      return false;
    }

    if (parentFamily === "magic-jewellery") {
      if (magicProduct) {
        if (selectedSubSlug) {
          const sub = children.find(
            (c) => String(c.slug || "").toLowerCase() === selectedSubSlug.toLowerCase()
          );
          return matchesAnimeSubcategory(p, sub?.name || selectedSubName, selectedSubSlug);
        }
        return true;
      }
      return false;
    }

    if (selectedSubSlug) {
      const sub = children.find(
        (c) => String(c.slug || "").toLowerCase() === selectedSubSlug.toLowerCase()
      );
      return matchesAnimeSubcategory(p, sub?.name || selectedSubName, selectedSubSlug);
    }

    if (children.length > 0) {
      return children.some((sub) => matchesAnimeSubcategory(p, sub.name, sub.slug));
    }

    return matchesAnimeSubcategory(p, mainParent.name, mainParent.slug);
  });
}