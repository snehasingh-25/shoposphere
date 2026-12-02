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