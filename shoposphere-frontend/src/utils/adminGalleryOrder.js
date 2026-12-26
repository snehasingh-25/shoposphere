/** @typedef {{ kind: 'existing' | 'new', index: number }} GalleryOrderEntry */

/**
 * @param {unknown[]} existingImages
 * @param {unknown[]} newImages
 * @returns {GalleryOrderEntry[]}
 */
export function buildGalleryOrder(existingImages = [], newImages = []) {
  const existing = (existingImages || []).map((_, index) => ({ kind: "existing", index }));
  const fresh = (newImages || []).map((_, index) => ({ kind: "new", index }));
  return [...existing, ...fresh];
}

/**
 * Remove duplicate kind+index entries (keeps first occurrence).
 * @param {GalleryOrderEntry[]} order
 */
export function dedupeGalleryOrder(order) {
  const seen = new Set();
  const out = [];
  for (const item of order || []) {
    const key = `${item.kind}-${item.index}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * @param {GalleryOrderEntry[] | undefined} prevOrder
 * @param {unknown[]} existingImages
 * @param {unknown[]} prevNewFiles — new files already in state before this batch
 * @param {unknown[]} addedFiles — files being added now
 * @returns {GalleryOrderEntry[]}
 */
export function appendFilesToGalleryOrder(prevOrder, existingImages, prevNewFiles, addedFiles) {
  if (!addedFiles?.length) {
    return prevOrder?.length ? dedupeGalleryOrder(prevOrder) : buildGalleryOrder(existingImages, prevNewFiles);
  }

  const startIdx = prevNewFiles.length;
  const additions = addedFiles.map((_, i) => ({ kind: "new", index: startIdx + i }));

  if (Array.isArray(prevOrder) && prevOrder.length > 0) {
    return dedupeGalleryOrder([...prevOrder, ...additions]);
  }

  return buildGalleryOrder(existingImages, [...prevNewFiles, ...addedFiles]);
}

/**
 * Pick a stable gallery order aligned with current files (preserves custom order when valid).
 * @param {GalleryOrderEntry[] | undefined} order
 * @param {unknown[]} existingImages
 * @param {unknown[]} newFiles
 */
export function resolveGalleryOrder(order, existingImages, newFiles) {
  const built = buildGalleryOrder(existingImages, newFiles);
  if (!built.length) return [];

  const list = order?.length ? dedupeGalleryOrder(order) : built;
  if (list.length !== built.length) return built;

  const valid = list.every((entry) => {
    if (entry.kind === "existing") return Boolean(existingImages[entry.index]);
    return Boolean(newFiles[entry.index]);
  });

  return valid ? list : built;
}

/**
 * Apply drag order to underlying URL/file arrays (optimistic local state).
 * @param {GalleryOrderEntry[]} order
 * @param {string[]} existingUrls
 * @param {File[]} newFiles
 */
export function materializeGalleryOrder(order, existingUrls = [], newFiles = []) {
  const resolved = resolveGalleryOrder(order, existingUrls, newFiles);
  /** @type {string[]} */
  const nextExisting = [];
  /** @type {File[]} */
  const nextNew = [];

  for (const item of resolved) {
    if (item.kind === "existing") {
      const url = existingUrls[item.index];
      if (url) nextExisting.push(url);
    } else {
      const file = newFiles[item.index];
      if (file) nextNew.push(file);
    }
  }

  return {
    existingUrls: nextExisting,
    newFiles: nextNew,
    galleryOrder: buildGalleryOrder(nextExisting, nextNew),
  };
}

/**
 * Keep preview blobs aligned after reordering File objects.
 * @param {File[]} nextFiles
 * @param {File[]} prevFiles
 * @param {string[]} prevPreviews
 */
export function reorderImagePreviews(nextFiles, prevFiles, prevPreviews) {
  if (!nextFiles.length) return [];
  return nextFiles.map((file) => {
    const idx = prevFiles.indexOf(file);
    if (idx >= 0 && prevPreviews[idx]) return prevPreviews[idx];
    return URL.createObjectURL(file);
  });
}

/**
 * @param {GalleryOrderEntry[]} order
 * @param {number} fromIndex
 * @param {number} toIndex
 */
export function moveGalleryOrder(order, fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= order.length || toIndex >= order.length) {
    return order;
  }
  const next = [...order];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * @param {GalleryOrderEntry[]} order
 * @param {GalleryOrderEntry} entry
 */
export function removeGalleryEntry(order, entry) {
  const next = (order || []).filter(
    (item) => !(item.kind === entry.kind && item.index === entry.index)
  );
  return next.map((item) => {
    if (item.kind === entry.kind && item.index > entry.index) {
      return { ...item, index: item.index - 1 };
    }
    return item;
  });
}

/**
 * @param {GalleryOrderEntry[]} galleryOrder
 * @param {string[]} existingUrls
 * @param {File[]} newFiles
 */
export function buildImageOrderSubmitPayload(galleryOrder, existingUrls, newFiles) {
  /** @type {{ type: string, value?: string, index?: number }[]} */
  const imageOrder = [];
  /** @type {File[]} */
  const filesInOrder = [];

  const resolved = resolveGalleryOrder(galleryOrder, existingUrls, newFiles);

  for (const item of resolved) {
    if (item.kind === "existing") {
      const url = existingUrls[item.index];
      if (url) imageOrder.push({ type: "existing", value: url });
    } else if (item.kind === "new") {
      const file = newFiles[item.index];
      if (file) {
        imageOrder.push({ type: "new", index: filesInOrder.length });
        filesInOrder.push(file);
      }
    }
  }

  return { imageOrder, filesInOrder };
}

/**
 * Ordered image URLs for display (blob URLs for new files).
 * @param {GalleryOrderEntry[] | undefined} galleryOrder
 * @param {string[]} existingUrls
 * @param {File[]} newFiles
 */
export function orderedGalleryImageUrls(galleryOrder, existingUrls, newFiles) {
  const resolved = resolveGalleryOrder(galleryOrder, existingUrls, newFiles);
  /** @type {string[]} */
  const urls = [];
  for (const item of resolved) {
    if (item.kind === "existing") {
      const url = existingUrls[item.index];
      if (url) urls.push(url);
    } else {
      const file = newFiles[item.index];
      if (file) urls.push(URL.createObjectURL(file));
    }
  }
  return urls;
}