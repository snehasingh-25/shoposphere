/**
 * @param {object} product
 */
function isPendingId(id) {
  return id != null && String(id).startsWith("pending-");
}

/**
 * @param {React.Dispatch<React.SetStateAction<object[]>>} setProducts
 * @param {React.MutableRefObject<Map<string | number, object>>} snapshotsRef
 * @param {{ product: object, isEdit: boolean }} payload
 */
export function mergeOptimisticProduct(setProducts, snapshotsRef, { product, isEdit }) {
  setProducts((prev) => {
    if (isEdit && product.id != null && !isPendingId(product.id)) {
      const idx = prev.findIndex((p) => p.id === product.id);
      if (idx >= 0) {
        snapshotsRef.current.set(product.id, prev[idx]);
        const next = [...prev];
        next[idx] = { ...prev[idx], ...product, _savePending: true };
        return next;
      }
    }
    const tempId = product.id ?? `pending-${Date.now()}`;
    snapshotsRef.current.set(tempId, null);
    return [{ ...product, id: tempId, _savePending: true }, ...prev];
  });
}

/**
 * @param {React.Dispatch<React.SetStateAction<object[]>>} setProducts
 * @param {React.MutableRefObject<Map<string | number, object>>} snapshotsRef
 * @param {import("../context/ToastContext").ToastContextValue} toast
 * @param {() => void} loadData
 * @param {{ product: object, isEdit: boolean, ok: boolean, data: object }} result
 */
export function settleOptimisticProductSave(setProducts, snapshotsRef, toast, loadData, { product, isEdit, ok, data }) {
  const tempId = product.id;
  const snap = snapshotsRef.current.get(tempId) ?? snapshotsRef.current.get(product.id);
  snapshotsRef.current.delete(tempId);
  if (product.id != null) snapshotsRef.current.delete(product.id);

  if (ok) {
    const serverProduct = { ...data, _savePending: false };
    setProducts((prev) => {
      if (isPendingId(tempId)) {
        const rest = prev.filter((p) => p.id !== tempId && p.id !== serverProduct.id);
        return [serverProduct, ...rest];
      }
      return prev.map((p) => (p.id === serverProduct.id ? serverProduct : p));
    });
    toast.success(isEdit ? "Product updated" : "Product created");
    loadData();
    return;
  }

  setProducts((prev) => {
    if (isPendingId(tempId)) {
      return prev.filter((p) => p.id !== tempId);
    }
    if (snap) {
      return prev.map((p) => (p.id === product.id ? { ...snap, _savePending: false } : p));
    }
    return prev.map((p) => (p.id === product.id ? { ...p, _savePending: false } : p));
  });
  toast.error(data?.error || data?.message || "Save failed — list reverted");
  loadData();
}

/**
 * @param {{
 *   setProducts: React.Dispatch<React.SetStateAction<object[]>>,
 *   snapshotsRef: React.MutableRefObject<Map<string | number, object>>,
 *   toast: import("../context/ToastContext").ToastContextValue,
 *   onCloseEdit: () => void,
 *   loadData: () => void,
 * }} opts
 */
export function createProductSaveHandler({ setProducts, snapshotsRef, toast, onCloseEdit, loadData }) {
  return (payload) => {
    if (!payload || typeof payload !== "object" || !payload.phase) {
      onCloseEdit();
      loadData();
      return;
    }

    if (payload.phase === "optimistic") {
      onCloseEdit();
      mergeOptimisticProduct(setProducts, snapshotsRef, {
        product: payload.product,
        isEdit: payload.isEdit,
      });
      toast.success(payload.isEdit ? "Saving changes…" : "Creating product…");

      payload.savePromise
        .then(({ ok, data }) => {
          settleOptimisticProductSave(setProducts, snapshotsRef, toast, loadData, {
            product: payload.product,
            isEdit: payload.isEdit,
            ok,
            data,
          });
        })
        .catch((err) => {
          settleOptimisticProductSave(setProducts, snapshotsRef, toast, loadData, {
            product: payload.product,
            isEdit: payload.isEdit,
            ok: false,
            data: { error: err?.message || "Network error" },
          });
        });
      return;
    }

    onCloseEdit();
    loadData();
  };
}

/**
 * Frame list optimistic merge (AdminAnimeFramesPage).
 */
export function mergeOptimisticFrame(setFrames, snapshotsRef, { frame, isEdit }) {
  setFrames((prev) => {
    if (isEdit && frame.id) {
      const idx = prev.findIndex((f) => f.id === frame.id);
      if (idx >= 0) {
        snapshotsRef.current.set(frame.id, prev[idx]);
        const next = [...prev];
        next[idx] = { ...prev[idx], ...frame, _savePending: true };
        return next;
      }
    }
    const tempId = frame.id ?? `pending-frame-${Date.now()}`;
    snapshotsRef.current.set(tempId, null);
    return [{ ...frame, id: tempId, _savePending: true }, ...prev];
  });
}

export function settleOptimisticFrameSave(setFrames, snapshotsRef, toast, loadData, { frame, isEdit, ok, data }) {
  const tempId = frame.id;
  const snap = snapshotsRef.current.get(tempId);
  snapshotsRef.current.delete(tempId);

  if (ok) {
    const serverFrame = { ...data, _savePending: false };
    setFrames((prev) => {
      if (isPendingId(tempId)) {
        const rest = prev.filter((f) => f.id !== tempId && f.id !== serverFrame.id);
        return [serverFrame, ...rest];
      }
      return prev.map((f) => (f.id === serverFrame.id ? serverFrame : f));
    });
    toast.success(isEdit ? "Frame updated" : "Frame created");
    loadData();
    return;
  }

  setFrames((prev) => {
    if (isPendingId(tempId)) return prev.filter((f) => f.id !== tempId);
    if (snap) return prev.map((f) => (f.id === frame.id ? { ...snap, _savePending: false } : f));
    return prev;
  });
  toast.error(data?.error || "Save failed");
  loadData();
}