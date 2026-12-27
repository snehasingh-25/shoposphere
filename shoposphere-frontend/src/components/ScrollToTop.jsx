import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const scrollPositions = new Map();

if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const prevPathRef = useRef(`${location.pathname}${location.search}`);

  useEffect(() => {
    const key = location.key;
    return () => {
      scrollPositions.set(key, window.scrollY);
    };
  }, [location.key]);

  useLayoutEffect(() => {
    const path = `${location.pathname}${location.search}`;
    const hash = location.hash;

    if (hash) {
      const id = hash.slice(1);
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "auto", block: "start" });
      }
      prevPathRef.current = path;
      return;
    }

    if (navigationType === "POP") {
      const savedY = scrollPositions.get(location.key);
      if (typeof savedY === "number") {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            const top = Math.min(savedY, maxY);
            window.scrollTo({ top, left: 0, behavior: "auto" });
          });
        });
      }
      prevPathRef.current = path;
      return;
    }

    const pathChanged = prevPathRef.current !== path;
    if (pathChanged) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
    prevPathRef.current = path;
  }, [location.pathname, location.search, location.hash, location.key, navigationType]);

  return null;
}