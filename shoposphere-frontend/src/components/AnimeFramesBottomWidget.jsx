import { Link, useLocation } from "react-router-dom";
import { memo } from "react";
import {
  isAnimeFramesShopRoute,
  isMagicJewelleryFramesRoute,
  is3dLayeredWallArtFramesRoute,
  LAYERED_3D_EXPLORE_PROMO_BANNER,
} from "../utils/frameCategoryHero";
import { isGlowDarkFramesRoute } from "../utils/glowDarkTheme";
import { GLOW_IN_DARK_EXPLORE_PROMO_BANNER } from "../constants/glowInDarkBanners";

function AnimeFramesBottomWidget() {
  const { pathname } = useLocation();
  if (!isAnimeFramesShopRoute(pathname) || isMagicJewelleryFramesRoute(pathname)) return null;

  const glowDark = isGlowDarkFramesRoute(pathname);
  const layered3d = is3dLayeredWallArtFramesRoute(pathname);

  if (layered3d) {
    return (
      <section
        className="px-4 sm:px-6 lg:px-8 pt-6 pb-2 sm:pt-8 sm:pb-3"
        aria-label="3D Layered Wall Art"
      >
        <div className="overflow-hidden rounded-2xl border border-black/10 shadow-[0_15px_45px_rgba(0,0,0,0.18)]">
          <img
            src={LAYERED_3D_EXPLORE_PROMO_BANNER}
            alt="3D Layered Wall Art — matches your vibes"
            className="block w-full h-auto"
            loading="lazy"
            width={1024}
            height={380}
          />
        </div>
      </section>
    );
  }

  if (glowDark) {
    return (
      <section
        className="frames-glow-dark-chrome w-full border-t border-[#39ff14]/20 px-4 sm:px-6 lg:px-8 pt-6 pb-2 sm:pt-8 sm:pb-3"
        aria-label="Glow in Dark Anime Frames"
      >
        <div className="overflow-hidden rounded-2xl border border-[#39ff14]/25 bg-black shadow-[0_0_28px_rgba(57,255,20,0.12)]">
          <img
            src={GLOW_IN_DARK_EXPLORE_PROMO_BANNER}
            alt="Glow in Dark Anime Frames — your favourite anime now glows at night"
            className="block w-full h-auto"
            loading="lazy"
            width={1024}
            height={380}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="px-4 sm:px-6 lg:px-8 pt-6 pb-2 sm:pt-8 sm:pb-3"
      aria-label="Create Your Own Anime Frame"
    >
      <Link
        to="/anime-frames/customize"
        className="group relative block w-full overflow-hidden rounded-2xl border border-black/10 shadow-[0_15px_45px_rgba(0,0,0,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_25px_60px_rgba(249,115,22,0.22)]"
      >
        <div className="relative w-full aspect-[1024/374] bg-[#0c0d10] overflow-hidden">
          <img
            src="/banners/custom-frame-promo-banner.png"
            alt="Create Your Own Anime Frame - Upload your favorite image and turn it into a custom anime frame"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.015]"
            loading="lazy"
          />

          <div
            className="absolute rounded-xl pointer-events-none transition-all duration-300 group-hover:ring-2 group-hover:ring-orange-400/50 group-hover:shadow-[0_0_25px_rgba(249,115,22,0.4)]"
            style={{
              left: "13.2%",
              top: "72.4%",
              width: "26.1%",
              height: "11.6%",
            }}
          />

          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-gradient-to-t from-black/20 via-transparent to-transparent"
          />
        </div>

        <div className="sr-only">
          <h2>Create Your Own Anime Frame</h2>
          <p>Upload your favorite image and turn it into a custom anime frame.</p>
          <span>Customize Your Frame →</span>
        </div>
      </Link>
    </section>
  );
}

export default memo(AnimeFramesBottomWidget);