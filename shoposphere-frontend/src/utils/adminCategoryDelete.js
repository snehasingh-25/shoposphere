import { API } from "../api";

export async function deleteCategoryRequest(categoryId) {
  const res = await fetch(`${API}/categories/${categoryId}`, {
    method: "DELETE",
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function isCategoryBlockedByProducts(data) {
  if (!data) return false;
  if (data.code === "CATEGORY_HAS_PRODUCTS") return true;
  const count = Number(data.productsCount);
  if (Number.isFinite(count) && count > 0) return true;
  const msg = String(data.message || data.error || "");
  return /product\(s\) are still using this category/i.test(msg);
}

export async function fetchCategoryLinkedProducts(categoryId) {
  const res = await fetch(`${API}/categories/${categoryId}/products`, {
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || "Failed to load linked products");
  }
  return data;
}

export async function reassignCategoryProducts(categoryId, targetCategoryId) {
  const res = await fetch(`${API}/categories/${categoryId}/reassign-products`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetCategoryId }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}