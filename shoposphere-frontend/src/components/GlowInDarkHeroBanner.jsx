import { GLOW_IN_DARK_BANNER_DESKTOP, GLOW_IN_DARK_BANNER_MOBILE } from "../constants/glowInDarkBanners";
import CategoryResponsiveHeroBanner from "./CategoryResponsiveHeroBanner";

/** @deprecated use CategoryResponsiveHeroBanner via getFrameCategoryHeroBanners */
export default function GlowInDarkHeroBanner(props) {
  return (
    <CategoryResponsiveHeroBanner
      mobileSrc={GLOW_IN_DARK_BANNER_MOBILE}
      desktopSrc={GLOW_IN_DARK_BANNER_DESKTOP}
      label="Glow in the Dark Frames"
      darkBackground
      {...props}
    />
  );
}