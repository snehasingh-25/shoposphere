import { parseJsonArray, sanitizeImageMetaList } from "./jsonDb.js";

/**
 * Merge existing URLs and newly uploaded URLs using optional imageOrder from the client.
 * imageOrder items: { type: "existing", value: url } | { type: "new", index: number }
 */
export function resolveOrderedImageUrls({ existingImages, uploadedImageUrls = [], imageOrder }) {
  const orderedItems = parseJsonArray(imageOrder);
  if (!orderedItems.length) {
    return null;
  }

  const orderedUrls = [];
  for (const item of orderedItems) {
    if (item?.type === "existing") {
      const value = String(item.value || "").trim();
      if (value) orderedUrls.push(value);
      continue;
    }

    if (item?.type === "new") {
      const idx = Number(item.index);
      if (Number.isInteger(idx) && idx >= 0 && idx < uploadedImageUrls.length) {
        orderedUrls.push(uploadedImageUrls[idx]);
      }
    }
  }

  if (orderedUrls.length > 0) {
    return orderedUrls.filter(Boolean);
  }

  const fallbackExisting = parseJsonArray(existingImages);
  return [...fallbackExisting, ...uploadedImageUrls].filter(Boolean);
}

/**
 * Rebuild imagesMeta array so index i matches imageUrls[i] (required after reorder).
 */
export function alignImageMetasToUrls(imageUrls, previousUrls, previousMetas, newMetaByUrl = new Map()) {
  const urls = Array.isArray(imageUrls) ? imageUrls.filter(Boolean) : [];
  if (!urls.length) return [];

  const prevUrlList = parseJsonArray(previousUrls);
  const prevMetaList = Array.isArray(previousMetas) ? previousMetas : parseJsonArray(previousMetas);

  const metaByUrl = new Map();
  prevUrlList.forEach((url, i) => {
    const meta = prevMetaList[i];
    if (url && meta) metaByUrl.set(url, meta);
  });
  prevMetaList.forEach((meta) => {
    const large = meta?.variants?.large;
    if (large && meta) metaByUrl.set(large, meta);
  });
  if (newMetaByUrl && typeof newMetaByUrl.forEach === "function") {
    newMetaByUrl.forEach((meta, url) => {
      if (url && meta) metaByUrl.set(url, meta);
    });
  }

  return sanitizeImageMetaList(urls.map((url) => metaByUrl.get(url)).filter(Boolean));
}