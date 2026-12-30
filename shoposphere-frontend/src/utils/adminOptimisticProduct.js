import { orderedGalleryImageUrls, resolveGalleryOrder } from "./adminGalleryOrder";

function firstVariantWithImages(productVariants = []) {
  return productVariants.find(
    (v) =>
      v.colorName?.trim() &&
      ((v.existingImages?.length || 0) > 0 || (v.images?.length || 0) > 0)
  );
}

/**
 * @param {object} params
 */
export function buildOptimisticShopProduct({
  formData,
  productVariants,
  product,
  selectedCategories,
  categories = [],
  isAnimeFrame = false,
}) {
  const primary = firstVariantWithImages(productVariants);
  const existing = (primary?.existingImages || []).filter(Boolean);
  const files = primary?.images || [];
  const galleryOrder = resolveGalleryOrder(primary?.galleryOrder, existing, files);
  const imageUrls = orderedGalleryImageUrls(galleryOrder, existing, files);

  const categoryLabels = (selectedCategories || [])
    .map((id) => categories.find((c) => c.id === id)?.name)
    .filter(Boolean);

  const isEdit = Boolean(product?.id);
  return {
    id: isEdit ? product.id : `pending-${Date.now()}`,
    name: formData.name?.trim() || "Untitled",
    description: formData.description || "",
    price: parseFloat(formData.price) || 0,
    originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : null,
    badge: formData.badge || null,
    isNew: Boolean(formData.isNew),
    isTrending: Boolean(formData.isTrending),
    isAnimeFrame: Boolean(product?.isAnimeFrame) || Boolean(isAnimeFrame),
    isActive: true,
    images: imageUrls,
    categories: categoryLabels.map((name) => ({ category: { name } })),
    _optimistic: true,
  };
}

/**
 * @param {object} params
 */
export function buildOptimisticFrameProduct({
  formData,
  frameExistingImages,
  frameNewImageFiles,
  frameGalleryOrder,
  product,
  animeSeries,
  frameIsActive,
}) {
  const existing = (frameExistingImages || []).filter(Boolean);
  const files = frameNewImageFiles || [];
  const galleryOrder = resolveGalleryOrder(frameGalleryOrder, existing, files);
  const imageUrls = orderedGalleryImageUrls(galleryOrder, existing, files);
  const isEdit = Boolean(product?.id);

  return {
    id: isEdit ? product.id : `pending-${Date.now()}`,
    name: formData.name?.trim() || "Untitled",
    description: formData.description || "",
    price: parseFloat(formData.price) || 0,
    originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : null,
    badge: formData.badge || null,
    animeSeries: animeSeries?.trim() || "",
    isAnimeFrame: true,
    isActive: frameIsActive !== false,
    images: imageUrls,
    _optimistic: true,
  };
}