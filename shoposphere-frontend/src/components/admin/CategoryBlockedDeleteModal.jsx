import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "../../context/ToastContext";
import AdminProductListRow from "./AdminProductListRow";
import {
  deleteCategoryRequest,
  fetchCategoryLinkedProducts,
  reassignCategoryProducts,
} from "../../utils/adminCategoryDelete";

function categoryOptions(allCategories, excludeId) {
  const mains = [...allCategories]
    .filter((c) => !c.parentId && c.id !== excludeId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const subsByParent = allCategories.reduce((acc, c) => {
    if (c.parentId && c.id !== excludeId) {
      if (!acc[c.parentId]) acc[c.parentId] = [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  Object.values(subsByParent).forEach((list) => list.sort((a, b) => (a.order || 0) - (b.order || 0)));

  const options = [];
  for (const main of mains) {
    options.push({ id: main.id, label: main.name });
    for (const sub of subsByParent[main.id] || []) {
      options.push({ id: sub.id, label: `↳ ${sub.name}` });
    }
  }
  return options;
}

export default function CategoryBlockedDeleteModal({
  category,
  allCategories,
  onClose,
  onSuccess,
  onEditProduct,
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [productCount, setProductCount] = useState(category?._count?.products || 0);
  const [showProducts, setShowProducts] = useState(false);
  const [targetCategoryId, setTargetCategoryId] = useState("");
  const [reassigning, setReassigning] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const options = useMemo(
    () => categoryOptions(allCategories || [], category?.id),
    [allCategories, category?.id]
  );

  const loadProducts = useCallback(async () => {
    if (!category?.id) return;
    setLoading(true);
    try {
      const data = await fetchCategoryLinkedProducts(category.id);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setProductCount(data.count ?? data.products?.length ?? 0);
    } catch (err) {
      toast.error(err.message || "Could not load products");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [category?.id, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!targetCategoryId && options.length) {
      setTargetCategoryId(String(options[0].id));
    }
  }, [options, targetCategoryId]);

  const handleReassign = async () => {
    if (!targetCategoryId) {
      toast.error("Choose a category to move products into");
      return;
    }
    setReassigning(true);
    try {
      const { ok, data } = await reassignCategoryProducts(category.id, Number(targetCategoryId));
      if (!ok) {
        toast.error(data.message || data.error || "Reassign failed");
        return;
      }
      toast.success(data.message || "Products reassigned");
      const remaining = data.remainingOnCategory ?? 0;
      setProductCount(remaining);
      if (remaining === 0) {
        setProducts([]);
      } else {
        await loadProducts();
      }
      onSuccess?.();
    } catch (err) {
      toast.error(err.message || "Reassign failed");
    } finally {
      setReassigning(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (productCount > 0) {
      toast.error("Reassign all products before deleting this category");
      return;
    }
    setDeleting(true);
    try {
      const { ok, data } = await deleteCategoryRequest(category.id);
      if (!ok) {
        toast.error(data.message || data.error || "Failed to delete category");
        if (data.code === "CATEGORY_HAS_PRODUCTS" || data.productsCount > 0) {
          setProductCount(data.productsCount || productCount);
          await loadProducts();
        }
        return;
      }
      toast.success("Category deleted");
      onSuccess?.();
      onClose?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete category");
    } finally {
      setDeleting(false);
    }
  };

  if (!category) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
      onClick={() => !reassigning && !deleting && onClose?.()}
      role="presentation"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border shadow-xl"
        style={{ backgroundColor: "var(--background)", borderColor: "var(--border)" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="category-blocked-delete-title"
      >
        <div className="p-5 border-b" style={{ borderColor: "var(--border)" }}>
          <h2 id="category-blocked-delete-title" className="text-lg font-bold" style={{ color: "var(--foreground)" }}>
            Delete &ldquo;{category.name}&rdquo;
          </h2>
          <p className="text-sm mt-2" style={{ color: "var(--muted)" }}>
            This category still has{" "}
            <strong style={{ color: "var(--foreground)" }}>{productCount}</strong> linked product
            {productCount === 1 ? "" : "s"}. Products are never deleted with a category — reassign them first.
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowProducts((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold border transition"
              style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
            >
              {showProducts ? "Hide products" : `View ${productCount} product(s)`}
            </button>
          </div>

          {showProducts && (
            <div className="rounded-lg border divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
              {loading ? (
                <div className="p-6 text-center text-sm text-muted">Loading products…</div>
              ) : products.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted">No products linked to this category.</div>
              ) : (
                products.map((product) => (
                  <AdminProductListRow
                    key={product.id}
                    product={product}
                    showActions={false}
                    onEdit={onEditProduct}
                  />
                ))
              )}
            </div>
          )}

          {productCount > 0 && (
            <div className="rounded-lg border p-4 space-y-3" style={{ borderColor: "var(--border)" }}>
              <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                Reassign all linked products to:
              </p>
              {options.length === 0 ? (
                <p className="text-sm text-muted">Create another category first, then reassign products.</p>
              ) : (
                <select
                  value={targetCategoryId}
                  onChange={(e) => setTargetCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-sm"
                  style={{ borderColor: "var(--border)", color: "var(--foreground)", backgroundColor: "var(--background)" }}
                >
                  {options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={reassigning || !options.length}
                onClick={handleReassign}
                className="w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-bold text-white transition disabled:opacity-50"
                style={{ backgroundColor: "var(--primary)" }}
              >
                {reassigning ? "Reassigning…" : `Reassign ${productCount} product(s)`}
              </button>
            </div>
          )}
        </div>

        <div className="p-5 border-t flex flex-wrap gap-2 justify-end" style={{ borderColor: "var(--border)" }}>
          <button
            type="button"
            onClick={onClose}
            disabled={reassigning || deleting}
            className="px-4 py-2 rounded-lg text-sm font-semibold border"
            style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteCategory}
            disabled={deleting || productCount > 0}
            title={productCount > 0 ? "Reassign all products first" : "Delete this category"}
            className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 transition disabled:opacity-40 disabled:hover:bg-red-500"
          >
            {deleting ? "Deleting…" : "Delete category"}
          </button>
        </div>
      </div>
    </div>
  );
}