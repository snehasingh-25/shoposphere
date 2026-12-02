/** Mobile + desktop static hero (single category). */
export default function CategoryResponsiveHeroBanner({
  mobileSrc,
  desktopSrc,
  label,
  className = "",
  darkBackground = false,
}) {
  if (!mobileSrc || !desktopSrc) return null;

  return (
    <section
      className={`w-full ${darkBackground ? "bg-black" : "bg-[#1a1612]"} ${className}`}
      aria-label={label || "Category hero"}
    >
      <div className="relative w-full max-w-[1600px] mx-auto overflow-hidden">
        <img
          src={mobileSrc}
          alt={label || "Category banner"}
          className="block w-full h-auto md:hidden"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        <img
          src={desktopSrc}
          alt=""
          aria-hidden
          className="hidden md:block w-full h-auto"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </div>
    </section>
  );
}