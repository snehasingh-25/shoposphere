import {
  CATEGORY_BANNER_DESKTOP,
  CATEGORY_BANNER_MOBILE,
} from "../constants/categoryBannerDimensions";

/** Mobile + desktop static hero — preserves uploaded 1024×448 / 1024×240 assets (no crop/stretch). */
const ACCENT_FRAME = {
  glow: "rounded-none md:rounded-b-lg ring-1 ring-[#39ff14]/25 ring-inset shadow-[0_0_36px_rgba(57,255,20,0.22),inset_0_0_48px_rgba(57,255,20,0.06)]",
  pink: "rounded-none md:rounded-b-lg ring-1 ring-pink-300/55 ring-inset shadow-[0_0_32px_rgba(244,114,182,0.32),0_0_56px_rgba(251,207,232,0.4),inset_0_0_28px_rgba(253,242,248,0.85)]",
};

/** @param {"glow" | "pink" | null} [accentGlow] */
export default function CategoryResponsiveHeroBanner({
  mobileSrc,
  desktopSrc,
  label,
  className = "",
  darkBackground = false,
  accentGlow = null,
}) {
  if (!mobileSrc || !desktopSrc) return null;

  const { width: mW, height: mH } = CATEGORY_BANNER_MOBILE;
  const { width: dW, height: dH } = CATEGORY_BANNER_DESKTOP;
  const frameClass = accentGlow ? ACCENT_FRAME[accentGlow] || "" : "";
  const sectionBg = darkBackground
    ? "bg-black"
    : accentGlow === "pink"
      ? "bg-gradient-to-b from-rose-50/90 via-white to-white"
      : "bg-[#0a0a0a]";

  return (
    <section
      className={`w-full ${sectionBg} ${className}`}
      aria-label={label || "Category hero"}
    >
      <div className={`mx-auto w-full max-w-[1600px] ${frameClass}`}>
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