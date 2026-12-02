/** Shop category used only for catalog wiring — not shown on homepage/category grid. */
export function isHiddenShopCategory(category) {
  if (!category) return false;
  const slug = String(category.slug || "").toLowerCase().trim();
  const name = String(category.name || "").trim().toLowerCase();
  return slug === "anime-frames" || name === "anime frames" || name === "anime frame";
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