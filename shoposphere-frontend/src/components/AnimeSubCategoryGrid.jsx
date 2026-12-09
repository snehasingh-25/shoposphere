import { useState, useEffect } from "react";
import { API } from "../api";
import {
  browseIconRingClass,
  browseNameClasses,
  browseStripLabelClass,
  browseStripWrapClass,
  browseUnderlineClasses,
  browseSkeletonRingClass,
} from "./categoryBrowseStripStyles";
import { isMagicJewelleryCategory, is3dLayeredWallArtCategory } from "../utils/frameCategoryHero";
import {
  GLOW_IN_DARK_ALL_SERIES_ICON,
  LAYERED_3D_ALL_SERIES_ICON,
} from "../constants/glowInDarkBanners";
import { isGlowInDarkCategory } from "../utils/glowDarkTheme";

const FALLBACK_IMAGE =
  "https://res.cloudinary.com/dgha7rmvi/image/upload/v1790938603/ecommerce/qgmkzkfugqwdw7clr431.jpg";

const ICON_SIZE =
  "w-16 h-16 sm:w-20 sm:h-20 lg:w-14 lg:h-14 rounded-full object-cover pointer-events-none select-none";

/**
 * Sub-categories shown as circular icons + label (same pattern as AnimeCategoryRow).
 * api: "categories" | "anime-categories"
 */
export default function AnimeSubCategoryGrid({
  parentSlug,
  parentName,
  selectedSubSlug,
  onSelectSubCategory,
  api = "categories",
  variant = "default",
  /** Parent category still loading from route — show strip skeleton only */
  forceLoading = false,
}) {
  const onDarkPage = variant === "premium";
  const routeRef = { slug: parentSlug, name: parentName };
  const glowNeonFromRoute = isGlowInDarkCategory(routeRef);
  const pinkGlowFromRoute = isMagicJewelleryCategory(routeRef);
  const [subCategories, setSubCategories] = useState([]);
  const [parent, setParent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!parentSlug || forceLoading) {
      if (forceLoading && parentSlug) {
        setLoading(true);
        setSubCategories([]);
        setParent(null);
      } else {
        setSubCategories([]);
        setParent(null);
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    setSubCategories([]);
    setParent(null);
    fetch(`${API}/${api}/subcategories/${encodeURIComponent(parentSlug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.subCategories)) {
          setParent(data.parent || null);
          setSubCategories(data.subCategories);
        } else {
          setParent(null);
          setSubCategories([]);
        }
      })
      .catch(() => {
        setParent(null);
        setSubCategories([]);
      })
      .finally(() => setLoading(false));
  }, [parentSlug, api, forceLoading]);

  if (loading) {
    const loadingStripOpts = {
      onDarkPage: onDarkPage && !pinkGlowFromRoute,
      glowNeon: glowNeonFromRoute,
      pinkGlow: pinkGlowFromRoute,
    };
    const pulseBg = browseSkeletonRingClass(loadingStripOpts);
    const pulseLine = glowNeonFromRoute
      ? "bg-zinc-800"
      : pinkGlowFromRoute
        ? "bg-pink-200/60"
        : onDarkPage
          ? "bg-zinc-700"
          : "bg-slate-100";
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-3">
        <div className={browseStripWrapClass(loadingStripOpts)}>
          <div className="flex gap-4 overflow-x-auto scrollbar-hide py-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center shrink-0 gap-2">
                <div className={`w-16 h-16 rounded-full animate-pulse ${pulseBg}`} />
                <div className={`h-3 w-14 rounded animate-pulse ${pulseLine}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!parent) return null;

  const categoryRef = parent || { slug: parentSlug, name: parentName };
  const glowNeon = isGlowInDarkCategory(categoryRef);
  const pinkGlow = isMagicJewelleryCategory(categoryRef);
  const stripOpts = { onDarkPage: onDarkPage && !pinkGlow, glowNeon, pinkGlow };
  const hideAllSeriesChip = isMagicJewelleryCategory(categoryRef);
  const allSeriesIcon = isGlowInDarkCategory(categoryRef)
    ? GLOW_IN_DARK_ALL_SERIES_ICON
    : is3dLayeredWallArtCategory(categoryRef)
      ? LAYERED_3D_ALL_SERIES_ICON
      : FALLBACK_IMAGE;

  if (!subCategories.length) {
    return (
      <section className="w-full px-4 sm:px-6 lg:px-8 py-4" aria-label={`${parentName} sub-categories`}>
        <div className={browseStripWrapClass(stripOpts)}>
        <p className={browseStripLabelClass(stripOpts)}>{parentName} — Browse by type</p>
        <p className="text-xs text-slate-500 px-1">
          No sub-categories yet. Add them from Admin →{" "}
          {api === "anime-categories" ? "Anime Categories" : "Categories"}.
        </p>
        </div>
      </section>
    );
  }

  const renderChip = (key, label, icon, isActive, onClick) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center shrink-0 text-center transition-all duration-200 cursor-pointer focus:outline-none"
      aria-pressed={isActive}
    >
      <img
        src={icon}
        alt={label}
        className={[
          ICON_SIZE,
          "transition-transform duration-300 group-hover:scale-105 active:scale-95",
          browseIconRingClass(isActive, stripOpts),
        ].join(" ")}
        loading="lazy"
        onError={(e) => {
          e.target.src = FALLBACK_IMAGE;
        }}
      />
      <span
        className={[
          "mt-1.5 lg:mt-1 text-xs tracking-tight transition-colors whitespace-nowrap max-w-[5.5rem] sm:max-w-none truncate sm:overflow-visible",
          browseNameClasses(isActive, stripOpts),
        ].join(" ")}
      >
        {label}
      </span>
      <div className={["h-0.5 rounded-full mt-1 transition-all duration-300", browseUnderlineClasses(isActive, stripOpts)].join(" ")} />
    </button>
  );

  return (
    <section className="w-full py-2 lg:py-1 bg-transparent" aria-label={`${parentName} sub-categories`}>
      <div className={browseStripWrapClass(stripOpts)}>
        <p className={browseStripLabelClass(stripOpts)}>{parentName} — Browse by type</p>
        <div className="flex items-center gap-3 sm:gap-6 lg:gap-4 overflow-x-auto scrollbar-hide py-1 px-1">
          {!hideAllSeriesChip
            ? renderChip(
                "all-series",
                "All Series",
                allSeriesIcon,
                !selectedSubSlug || selectedSubSlug === "all",
                () => onSelectSubCategory && onSelectSubCategory({ slug: "all", name: "All Series" })
              )
            : null}
          {subCategories.map((sub) => {
            const isActive =
              (selectedSubSlug || "").toLowerCase().trim() === (sub.slug || "").toLowerCase().trim();
            return renderChip(sub.id, sub.name, sub.imageUrl || FALLBACK_IMAGE, isActive, () =>
              onSelectSubCategory && onSelectSubCategory(sub)
            );
          })}
        </div>
      </div>
    </section>
  );
}