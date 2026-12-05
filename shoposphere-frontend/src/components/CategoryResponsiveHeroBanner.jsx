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
      <div className="relative mx-auto w-full max-w-[1600px] overflow-hidden aspect-[9/16] max-h-[min(72vh,720px)] md:aspect-[21/9] md:max-h-none">
        <img
          src={mobileSrc}
          alt={label || "Category banner"}
          className="absolute inset-0 h-full w-full object-cover object-center md:hidden"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={1080}
          height={1920}
        />
        <img
          src={desktopSrc}
          alt=""
          aria-hidden
          className="absolute inset-0 hidden h-full w-full object-cover object-center md:block"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={1920}
          height={820}
        />
      </div>
    </section>
  );
}