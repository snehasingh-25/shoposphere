import {
  CATEGORY_BANNER_DESKTOP,
  CATEGORY_BANNER_MOBILE,
} from "../constants/categoryBannerDimensions";

/** Mobile + desktop static hero — preserves uploaded 1024×448 / 1024×240 assets (no crop/stretch). */
export default function CategoryResponsiveHeroBanner({
  mobileSrc,
  desktopSrc,
  label,
  className = "",
  darkBackground = false,
}) {
  if (!mobileSrc || !desktopSrc) return null;

  const { width: mW, height: mH } = CATEGORY_BANNER_MOBILE;
  const { width: dW, height: dH } = CATEGORY_BANNER_DESKTOP;

  return (
    <section
      className={`w-full ${darkBackground ? "bg-black" : "bg-[#0a0a0a]"} ${className}`}
      aria-label={label || "Category hero"}
    >
      <div className="mx-auto w-full max-w-[1600px]">
        <img
          src={mobileSrc}
          alt={label || "Category banner"}
          className="block w-full h-auto md:hidden"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={mW}
          height={mH}
        />
        <img
          src={desktopSrc}
          alt={label ? `${label} (desktop)` : "Category banner"}
          className="hidden md:block w-full h-auto"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={dW}
          height={dH}
        />
      </div>
    </section>
  );
}