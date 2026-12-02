import { useLocation } from "react-router-dom";

import { INSTAGRAM_HANDLE } from "../constants/site";
import { isGlowDarkFramesRoute } from "../utils/glowDarkTheme";

const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE.replace(/^@/, "")}`;

const HIDE_FOLLOW_STRIP = ["/cart", "/checkout", "/order-success"];

function shouldHideStrip(pathname) {
  return HIDE_FOLLOW_STRIP.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export default function FollowUsStrip() {
  const { pathname } = useLocation();

  if (shouldHideStrip(pathname)) return null;

  const glowDark = isGlowDarkFramesRoute(pathname);

  return (
    <section
      className={`border-t text-center py-8 px-4 ${
        glowDark ? "frames-glow-dark-chrome border-[#39ff14]/20" : "border-design"
      }`}
      style={glowDark ? undefined : { background: "var(--background)" }}
      aria-label="Follow us on Instagram"
    >
      <p className="text-lg sm:text-xl tracking-wide" style={{ color: "var(--foreground)" }}>
        <span className="font-bold">Follow Us </span>
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Follow Descko on Instagram"
          className="font-normal transition-opacity hover:opacity-80"
          style={{ color: "var(--primary)" }}
        >
          @{INSTAGRAM_HANDLE.replace(/^@/, "")}
        </a>
      </p>
    </section>
  );
}
