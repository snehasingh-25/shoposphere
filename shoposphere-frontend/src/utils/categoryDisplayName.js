/** Shop categories kept for catalog wiring but hidden from home / category browse UI. */
const HIDDEN_BROWSE_SLUGS = new Set(["anime-frames", "frames"]);

const HIDDEN_BROWSE_NAMES = new Set(["anime frames", "anime frame", "frames"]);

export function isHiddenShopCategory(category) {
  if (!category) return false;
  const slug = String(category.slug || "").toLowerCase().trim();
  const name = String(category.name || "").trim().toLowerCase();
  if (HIDDEN_BROWSE_SLUGS.has(slug)) return true;
  if (HIDDEN_BROWSE_NAMES.has(name)) return true;
  return false;
}

/** Customer-facing label for a category (hides legacy "Anime Frames" name). */
export function categoryDisplayName(categoryOrName) {
  const name =
    typeof categoryOrName === "string"
      ? categoryOrName
      : categoryOrName?.name || "";
  const slug =
    typeof categoryOrName === "object" && categoryOrName
      ? String(categoryOrName.slug || "").toLowerCase().trim()
      : "";

  const normalized = String(name).trim().toLowerCase();
  if (
    slug === "anime-frames" ||
    normalized === "anime frames" ||
    normalized === "anime frame"
  ) {
    return "Frames";
  }
  return name || "Collection";
}