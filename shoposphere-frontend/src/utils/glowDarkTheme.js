const GLOW_DARK_SLUGS = new Set([
  "glow",
  "glow-in-dark",
  "glow-in-the-dark",
  "glow-and-dark",
  "glow-and-dark-frames",
  "glow-in-dark-frames",
]);

/** Parent category slug/name for the neon “Glow in Dark” frames shop. */
export function isGlowInDarkCategory(parent) {
  if (!parent) return false;
  const slug = String(parent.slug || "").toLowerCase().trim();
  const name = String(parent.name || "").toLowerCase().trim();
  if (GLOW_DARK_SLUGS.has(slug)) return true;
  if (slug.includes("glow") && slug.includes("dark")) return true;
  if (name.includes("glow") && name.includes("dark")) return true;
  return false;
}

/** True on /anime-frames/:glow-category (and sub-routes). */
export function isGlowDarkFramesRoute(pathname) {
  if (!pathname?.startsWith("/anime-frames")) return false;
  if (pathname === "/anime-frames" || pathname.startsWith("/anime-frames/customize")) return false;
  const parts = pathname.split("/").filter(Boolean);
  const categorySlug = parts[1];
  if (!categorySlug) return false;
  return isGlowInDarkCategory({ slug: categorySlug, name: categorySlug });
}