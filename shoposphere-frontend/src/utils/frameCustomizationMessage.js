/**
 * Structured frame customization metadata stored in cart/order customMessage
 * (backward compatible with existing `Design: Name` lines).
 */

export function buildFrameCustomMessage({ designName, designId, whatsapp, placement }) {
  const lines = [];
  if (designName) lines.push(`Design: ${designName}`);
  if (designId != null && designId !== "") lines.push(`DesignId: ${designId}`);
  if (whatsapp) lines.push(`WhatsApp: ${String(whatsapp).trim()}`);
  if (placement && typeof placement === "object") {
    lines.push(`Placement: ${JSON.stringify(placement)}`);
  }
  return lines.join("\n");
}

export function parseFrameCustomMessage(raw) {
  const text = String(raw || "");
  const result = {
    designName: null,
    designId: null,
    whatsapp: null,
    placement: null,
  };
  const designMatch = text.match(/Design:\s*([^\n\r]+)/i);
  if (designMatch) result.designName = designMatch[1].trim();
  const idMatch = text.match(/DesignId:\s*(\d+)/i);
  if (idMatch) result.designId = Number(idMatch[1]);
  const waMatch = text.match(/WhatsApp:\s*([+\d\s-]+)/i);
  if (waMatch) result.whatsapp = waMatch[1].replace(/\D/g, "");
  const placementMatch = text.match(/Placement:\s*(\{[\s\S]*?\})(?:\n|$)/);
  if (placementMatch) {
    try {
      result.placement = JSON.parse(placementMatch[1]);
    } catch {
      result.placement = null;
    }
  }
  return result;
}

/** Wall-art frame sizes shown in customization (not Magic Jewellery). */
export const FRAME_CUSTOMIZATION_SIZE_LABELS = ["A4", "A3"];
export const FRAME_SIZE_A4_PRICE = 599;
export const FRAME_SIZE_A3_PRICE = 899;

export function deriveFrameSizeVariants(product) {
  const byLabel = new Map();
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  for (const v of variants) {
    const label = String(v.sizeLabel || v.label || "").trim().toUpperCase();
    if (!label) continue;
    if (!byLabel.has(label)) {
      byLabel.set(label, {
        id: v.id,
        label,
        price: Number(v.price ?? 0),
        originalPrice: v.originalPrice != null ? Number(v.originalPrice) : null,
        stock: Math.max(0, Number(v.stock ?? 0)),
      });
    }
  }
  if (byLabel.size === 0 && Array.isArray(product?.sizes)) {
    for (const s of product.sizes) {
      const label = String(s.label || "").trim().toUpperCase();
      if (!label || byLabel.has(label)) continue;
      byLabel.set(label, {
        id: s.id ?? null,
        label,
        price: Number(s.price ?? 0),
        originalPrice: s.originalPrice != null ? Number(s.originalPrice) : null,
        stock: Math.max(0, Number(s.stock ?? 0)),
      });
    }
  }
  const order = ["A4", "A3", "A1"];
  return [...byLabel.values()].sort(
    (a, b) => (order.indexOf(a.label) === -1 ? 99 : order.indexOf(a.label)) - (order.indexOf(b.label) === -1 ? 99 : order.indexOf(b.label))
  );
}

const FRAME_SIZE_SORT_ORDER = ["A4", "A3"];

function sortFrameCustomizationSizes(list) {
  return [...list].sort((a, b) => {
    const ai = FRAME_SIZE_SORT_ORDER.indexOf(String(a.label || "").toUpperCase());
    const bi = FRAME_SIZE_SORT_ORDER.indexOf(String(b.label || "").toUpperCase());
    const aRank = ai === -1 ? 99 : ai;
    const bRank = bi === -1 ? 99 : bi;
    if (aRank !== bRank) return aRank - bRank;
    return String(a.label).localeCompare(String(b.label));
  });
}

/** Default selected size in customise modal: A4 when offered, else first available. */
export function pickDefaultFrameSizeLabel(sizes = []) {
  if (!Array.isArray(sizes) || sizes.length === 0) return "A4";
  const a4 = sizes.find((s) => String(s.label || "").toUpperCase() === "A4");
  return a4?.label || sizes[0].label || "A4";
}

/** A4 + A3 only for standard frame categories; empty when sizes are hidden (e.g. Magic Jewellery). */
export function deriveFrameCustomizationSizes(product, { hideFrameSizes = false } = {}) {
  if (hideFrameSizes) return [];
  const fromProduct = sortFrameCustomizationSizes(
    deriveFrameSizeVariants(product).filter((s) =>
      FRAME_CUSTOMIZATION_SIZE_LABELS.includes(String(s.label || "").toUpperCase())
    )
  );
  if (fromProduct.length > 0) return fromProduct;
  return [
    { id: null, label: "A4", price: FRAME_SIZE_A4_PRICE, originalPrice: null, stock: 0 },
    { id: null, label: "A3", price: FRAME_SIZE_A3_PRICE, originalPrice: null, stock: 0 },
  ];
}

function variantToCartSelection(v) {
  return {
    id: v.id,
    label: String(v.sizeLabel || v.label || "Standard").trim(),
    price: Number(v.price ?? 0),
    originalPrice: v.originalPrice != null ? Number(v.originalPrice) : null,
  };
}

/** When frame sizes are hidden, match admin frameBasePrice / cheapest SKU — not arbitrary variant order. */
export function pickCustomizationCartVariant(product, selectedSize, hideFrameSizes) {
  if (!hideFrameSizes && selectedSize?.id) return selectedSize;

  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const withId = variants.filter((v) => v?.id);
  if (!withId.length) return selectedSize || null;

  if (hideFrameSizes) {
    const base =
      product?.frameBasePrice != null && product.frameBasePrice !== ""
        ? Number(product.frameBasePrice)
        : null;
    if (base != null && Number.isFinite(base)) {
      const priceMatch = withId.find((v) => Math.abs(Number(v.price) - base) < 0.01);
      if (priceMatch) return variantToCartSelection(priceMatch);
    }
    const active = withId.filter((v) => v.isActive !== false);
    const pool = active.length ? active : withId;
    const cheapest = pool.reduce((best, v) => {
      const p = Number(v.price ?? Infinity);
      if (!best || p < Number(best.price ?? Infinity)) return v;
      return best;
    }, null);
    if (cheapest) return variantToCartSelection(cheapest);
  }

  const preferred =
    withId.find((v) => v.isActive !== false) || withId[0];
  return variantToCartSelection(preferred);
}

export function formatDeliveryEta(daysFromNow = 5) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}