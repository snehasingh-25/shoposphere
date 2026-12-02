import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API } from "../api";
import {
  browseIconRingClass,
  browseNameClasses,
  browseStripLabelClass,
  browseStripWrapClass,
  browseUnderlineClasses,
} from "./categoryBrowseStripStyles";

const ALL_SERIES_IMAGE = "https://res.cloudinary.com/dgha7rmvi/image/upload/v1790938603/ecommerce/qgmkzkfugqwdw7clr431.jpg";

const ICON_SIZE =
  "w-16 h-16 sm:w-20 sm:h-20 lg:w-12 lg:h-12 rounded-full object-cover pointer-events-none select-none";

export default function AnimeCategoryRow({ selectedSeries = "All Series", onSelectSeries }) {
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();
  const stripOpts = { onDarkPage: false };

  useEffect(() => {
    fetch(`${API}/anime-categories`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped = [
            { id: "all", name: "All Series", slug: "all", icon: ALL_SERIES_IMAGE },
            ...data.map((item) => ({
              id: item.id,
              name: item.name,
              slug: item.slug,
              icon: item.imageUrl || ALL_SERIES_IMAGE,
            })),
          ];
          setCategories(mapped);
        } else {
          setCategories([]);
        }
      })
      .catch((err) => {
        console.error("Failed to load dynamic anime categories:", err);
        setCategories([]);
      });
  }, []);

  if (!categories || categories.length === 0) {
    return null;
  }

  return (
    <section className="w-full py-2 lg:py-1 bg-transparent" aria-label="Frames categories">
      <div className={browseStripWrapClass(stripOpts)}>
        <p className={browseStripLabelClass(stripOpts)}>Frames — Browse by type</p>
        <div className="flex items-center gap-3 sm:gap-6 lg:gap-4 overflow-x-auto scrollbar-hide py-1 px-1">
          {categories.map((cat) => {
            const isActive =
              (selectedSeries || "").toLowerCase().trim() === (cat.name || "").toLowerCase().trim() ||
              (selectedSeries || "").toLowerCase().trim() === (cat.slug || "").toLowerCase().trim();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (cat.slug === "all") {
                    onSelectSeries && onSelectSeries("All Series", "all");
                  } else {
                    navigate(`/anime-frames/${encodeURIComponent(cat.slug)}`);
                  }
                }}
                className="group flex flex-col items-center shrink-0 text-center transition-all duration-200 cursor-pointer focus:outline-none"
                aria-pressed={isActive}
              >
                <img
                  src={cat.icon}
                  alt={cat.name}
                  className={[
                    ICON_SIZE,
                    "transition-transform duration-300 group-hover:scale-105 active:scale-95",
                    browseIconRingClass(isActive, stripOpts),
                  ].join(" ")}
                  loading="lazy"
                  onError={(e) => {
                    e.target.src = ALL_SERIES_IMAGE;
                  }}
                />
                <span
                  className={[
                    "mt-1.5 lg:mt-1 text-xs tracking-tight transition-colors whitespace-nowrap",
                    browseNameClasses(isActive, stripOpts),
                  ].join(" ")}
                >
                  {cat.name}
                </span>
                <div
                  className={[
                    "h-0.5 rounded-full mt-1 transition-all duration-300",
                    browseUnderlineClasses(isActive, stripOpts),
                  ].join(" ")}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}