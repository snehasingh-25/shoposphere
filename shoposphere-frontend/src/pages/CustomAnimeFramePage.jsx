import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API } from "../api";
import ProductCustomizationModal from "../components/ProductCustomizationModal";

export default function CustomAnimeFramePage() {
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    document.title = "Customize Your Own Frame | Descko";
    window.scrollTo(0, 0);

    (async () => {
      try {
        const res = await fetch(`${API}/anime-frames/customize-product`);
        if (res.ok) {
          const data = await res.json();
          setProduct(data);
          return;
        }
        const fallback = await fetch(`${API}/products?search=${encodeURIComponent("Customize Your Own Frame")}`);
        const list = await fallback.json();
        if (Array.isArray(list)) {
          const found =
            list.find((p) => (p.name || "").trim().toLowerCase() === "customize your own frame") ||
            list.find((p) => p.isCustomizable && p.isAnimeFrame);
          if (found) {
            setProduct(found);
            return;
          }
        }
        const errBody = await res.json().catch(() => ({}));
        setLoadError(errBody.error || "Custom frame product is not available right now.");
      } catch (err) {
        console.error("Failed to load custom frame product:", err);
        setLoadError("Could not load the customizer. Please try again.");
      } finally {
        setLoading(false);
      }
    })();

    return () => {
      document.title = "Descko | Premium Gifts & Merchandise";
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[50vh] grid place-items-center text-sm font-medium text-neutral-600">
        Loading customizer…
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <p className="text-neutral-700 font-medium">{loadError || "Custom frame product is not available right now."}</p>
        <p className="mt-2 text-xs text-neutral-500">
          In Admin → Products, edit &quot;Customize Your Own Frame&quot; and enable customization, or restart the backend
          to auto-create the product.
        </p>
        <Link to="/anime-frames" className="mt-4 inline-block text-sm font-bold underline">
          Back to Frames
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <div className="border-b border-black/5 bg-white px-4 py-3 text-center text-xs text-slate-500">
        <Link to="/anime-frames" className="font-semibold text-slate-800 hover:underline">
          ← Frames
            </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-900">Customize</span>
      </div>
      <ProductCustomizationModal
        open
        product={product}
        onClose={() => navigate("/anime-frames")}
        maxQuantity={99}
      />
    </div>
  );
}