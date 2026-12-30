/**
 * Returns a new array with elements in random order (Fisher-Yates shuffle).
 * Does not mutate the input. O(n), safe for use after fetch.
 * Use for product listings to show a different order on each refresh or route visit.
 */
export function shuffleArray(arr) {
  if (!Array.isArray(arr) || arr.length <= 1) return [...(arr || [])];
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const HOME_TRENDING_ORDER_KEY = "descko_home_trending_order";

function sameProductIdSet(orderIds, products) {
  if (!Array.isArray(orderIds) || !Array.isArray(products) || orderIds.length !== products.length) {
    return false;
  }
  const ids = new Set(products.map((p) => p?.id).filter((id) => id != null));
  if (ids.size !== products.length) return false;
  return orderIds.every((id) => ids.has(id));
}

/**
 * Keeps listing order stable when the user returns via browser back (session cache).
 * Re-shuffles only when the product set changes or no cache exists.
 */
export function shuffleOrRestoreOrder(products, storageKey) {
  const list = Array.isArray(products) ? products : [];
  if (list.length <= 1) return [...list];

  try {
    const raw = sessionStorage.getItem(storageKey);
    const orderIds = raw ? JSON.parse(raw) : null;
    if (Array.isArray(orderIds) && sameProductIdSet(orderIds, list)) {
      const byId = new Map(list.map((p) => [p.id, p]));
      return orderIds.map((id) => byId.get(id)).filter(Boolean);
    }
  } catch {
    /* ignore corrupt cache */
  }

  const shuffled = shuffleArray(list);
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(shuffled.map((p) => p.id)));
  } catch {
    /* ignore quota errors */
  }
  return shuffled;
}

export function categoryProductsOrderKey(categorySlug, trending = false) {
  return `descko_cat_order_${categorySlug || "all"}_${trending ? "trending" : "all"}`;
}
