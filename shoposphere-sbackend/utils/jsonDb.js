/**
 * Product.text columns store JSON as strings. Multer/multipart bodies are always strings,
 * but guards here prevent accidental double-encoding or raw arrays reaching Prisma.
 */

export function parseJsonArray(raw) {
  if (raw == null || raw === "") return [];
  if (Array.isArray(raw)) return raw;
  try {
    let parsed = JSON.parse(String(raw));
    while (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        break;
      }
    }
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** @param {unknown} value @param {{ allowNull?: boolean, fallback?: string }} [opts] */
export function toJsonTextField(value, opts = {}) {
  const { allowNull = false, fallback = "[]" } = opts;
  if (value == null || value === "") {
    return allowNull ? null : fallback;
  }
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value));
    } catch {
      return JSON.stringify(value);
    }
  }
  return JSON.stringify(value);
}

/** ImageMeta[] safe for JSON.stringify (numbers only, no undefined). */
export function sanitizeImageMetaList(metas) {
  if (!Array.isArray(metas)) return [];
  return metas
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      id: String(m.id ?? ""),
      publicId: String(m.publicId ?? ""),
      variants: m.variants && typeof m.variants === "object" ? m.variants : {},
      width: Number(m.width) || 0,
      height: Number(m.height) || 0,
      sizeBytes: Number(m.sizeBytes) || 0,
      format: String(m.format ?? "webp"),
      storage: String(m.storage ?? "cloudinary"),
    }))
    .filter((m) => m.id && m.variants?.large);
}

export function formatPrismaProductError(error) {
  if (!error) return "Failed to save product";
  if (error.code === "P2002") {
    const target = error.meta?.target;
    if (Array.isArray(target) && target.includes("sku")) {
      return "A variant with this SKU already exists. Change SKU or edit the existing product.";
    }
    return "A record with this value already exists.";
  }
  if (error.code === "P2003") {
    return "Invalid category selected. Refresh the page, pick categories again, and retry.";
  }
  const msg = String(error.message || "");
  if (msg.includes("Expected String") && msg.includes("images")) {
    return "Image data was invalid. Re-upload gallery images and try again.";
  }
  if (msg.includes("Unknown argument") && msg.includes("showHardprintVideo")) {
    return "Server database is out of date. Run prisma db push on the API server, then restart.";
  }
  return msg.split("\n").pop()?.trim() || msg.slice(0, 280) || "Failed to save product";
}