import { useCallback, useEffect, useMemo, useState } from "react";
import { API } from "../../api";
import { useToast } from "../../context/ToastContext";
import {
  DEFAULT_HARDPRINT_VIDEO_URL,
  HARDPRINT_VIDEO_OPTIONS,
  HARDPRINT_VIDEO_TITLE,
  resolveHardprintVideoSrc,
} from "../../constants/hardprintVideo";

function productLabel(p) {
  const base = p?.name || `Product #${p?.id}`;
  return p?.isAnimeFrame ? `${base} (Frame)` : base;
}

function initialVideoUrl(product) {
  const stored = product?.hardprintVideoUrl;
  if (stored && HARDPRINT_VIDEO_OPTIONS.some((o) => o.value === stored)) return stored;
  return DEFAULT_HARDPRINT_VIDEO_URL;
}

export default function HardprintVideoProductPicker({ defaultFilter = "all", embedded = false }) {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [videoByProductId, setVideoByProductId] = useState({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState(defaultFilter);
  const [previewUrl, setPreviewUrl] = useState(DEFAULT_HARDPRINT_VIDEO_URL);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/products?all=true&limit=0`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load products");
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setProducts(list);

      const enabled = list.filter((p) => p.showHardprintVideo);
      setSelectedIds(new Set(enabled.map((p) => p.id)));
      const videoMap = {};
      for (const p of enabled) {
        videoMap[p.id] = initialVideoUrl(p);
      }
      setVideoByProductId(videoMap);
    } catch (e) {
      toast.error(e.message || "Could not load products");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "frames" && !p.isAnimeFrame) return false;
      if (filter === "shop" && p.isAnimeFrame) return false;
      if (!q) return true;
      return productLabel(p).toLowerCase().includes(q) || String(p.id).includes(q);
    });
  }, [products, search, filter]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));

  const setProductVideo = (productId, videoUrl) => {
    setVideoByProductId((prev) => ({ ...prev, [productId]: videoUrl }));
  };

  const toggleId = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setVideoByProductId((vPrev) => ({
          ...vPrev,
          [id]: vPrev[id] || DEFAULT_HARDPRINT_VIDEO_URL,
        }));
      }
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach((p) => next.delete(p.id));
      } else {
        filtered.forEach((p) => {
          next.add(p.id);
        });
        setVideoByProductId((vPrev) => {
          const merged = { ...vPrev };
          filtered.forEach((p) => {
            if (!merged[p.id]) merged[p.id] = initialVideoUrl(p);
          });
          return merged;
        });
      }
      return next;
    });
  };

  const handleSave = async () => {
    const missingVideo = [...selectedIds].find((id) => !videoByProductId[id]);
    if (missingVideo) {
      toast.error("Choose a hang video for each selected product");
      return;
    }

    setSaving(true);
    try {
      const selections = [...selectedIds].map((productId) => ({
        productId,
        videoUrl: videoByProductId[productId],
      }));
      const res = await fetch(`${API}/products/hardprint-video/selection`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selections }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || "Save failed");
      toast.success(`Hang video saved for ${selections.length} product(s)`);
      await loadProducts();
    } catch (e) {
      toast.error(e.message || "Could not save selection");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={embedded ? "space-y-4" : "mb-8 rounded-2xl border-2 p-4 md:p-6 space-y-4"}
      style={embedded ? undefined : { borderColor: "var(--border)", backgroundColor: "var(--card)" }}
    >
      {!embedded ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--foreground)" }}>
              {HARDPRINT_VIDEO_TITLE} — product picker
            </h2>
            <p className="text-sm mt-1 text-muted max-w-2xl">
              Enable the hang tutorial per product and pick which of the four clips to show.
            </p>
          </div>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            {selectedIds.size} selected
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
            Products with hang video
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            {selectedIds.size} selected
          </span>
        </div>
      )}

      <div className="text-center space-y-3">
        <p className="text-sm font-bold" style={{ color: "var(--foreground)" }}>
          Preview clips
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {HARDPRINT_VIDEO_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPreviewUrl(opt.value)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                previewUrl === opt.value ? "ring-2 ring-offset-1" : ""
              }`}
              style={{
                borderColor: "var(--border)",
                color: "var(--foreground)",
                backgroundColor: previewUrl === opt.value ? "var(--secondary)" : "transparent",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div
          className="mx-auto rounded-xl overflow-hidden border max-w-[11rem] aspect-[9/16] bg-black"
          style={{ borderColor: "var(--border)" }}
        >
          <video
            key={previewUrl}
            src={resolveHardprintVideoSrc(previewUrl)}
            className="w-full h-full object-cover"
            muted
            playsInline
            controls
            preload="none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or ID…"
          className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border text-sm"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border text-sm"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
        >
          <option value="all">All products</option>
          <option value="frames">Frames only</option>
          <option value="shop">Shop only</option>
        </select>
        <button
          type="button"
          onClick={toggleAllFiltered}
          disabled={loading || filtered.length === 0}
          className="px-3 py-2 rounded-lg text-sm font-semibold border"
          style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
        >
          {allFilteredSelected ? "Clear visible" : "Select visible"}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 rounded-lg text-sm font-bold text-white"
          style={{ backgroundColor: "var(--primary)" }}
        >
          {saving ? "Saving…" : "Save selection"}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading products…</p>
      ) : (
        <div
          className="max-h-96 overflow-y-auto rounded-xl border divide-y"
          style={{ borderColor: "var(--border)" }}
        >
          {filtered.length === 0 ? (
            <p className="p-4 text-sm text-muted">No products match your filters.</p>
          ) : (
            filtered.map((p) => {
              const checked = selectedIds.has(p.id);
              return (
                <div
                  key={p.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-3 hover:bg-black/[0.03]"
                >
                  <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(p.id)}
                      className="w-4 h-4 rounded shrink-0"
                    />
                    <span className="text-sm font-medium truncate" style={{ color: "var(--foreground)" }}>
                      {productLabel(p)}
                    </span>
                    <span className="text-xs text-muted tabular-nums shrink-0">#{p.id}</span>
                  </label>
                  {checked ? (
                    <select
                      value={videoByProductId[p.id] || DEFAULT_HARDPRINT_VIDEO_URL}
                      onChange={(e) => setProductVideo(p.id, e.target.value)}
                      className="w-full sm:w-52 px-2 py-1.5 rounded-lg border text-sm shrink-0"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--input)",
                        color: "var(--foreground)",
                      }}
                    >
                      {HARDPRINT_VIDEO_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-muted sm:w-52">—</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}