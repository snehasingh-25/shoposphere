import { DEFAULT_HARDPRINT_VIDEO_URL } from "../constants/hardprintVideo";

export const DEFAULT_FRAME_RETURN_EXCHANGE =
  "7-Day Safe Delivery & Replacement Guarantee. If your frame arrives damaged or with any acrylic flaw, we provide instant free replacement.";

export const DEFAULT_FRAME_SIZES = [
  { label: "A4", price: 699, originalPrice: 1299, stock: 50 },
  { label: "A3", price: 1099, originalPrice: 1699, stock: 50 },
  { label: "A2", price: 1599, originalPrice: 2199, stock: 50 },
];

export function frameSizesFromProduct(product) {
  if (!product) return DEFAULT_FRAME_SIZES.map((s) => ({ ...s }));
  const minP = product.minPrice ?? product.price ?? product.variants?.[0]?.price ?? 699;
  const origP = product.originalPrice ?? "";
  if (Array.isArray(product.sizes) && product.sizes.length > 0) {
    return product.sizes.map((s) => ({
      label: s.label || s.sizeLabel,
      price: s.price,
      originalPrice: s.originalPrice,
      stock: s.stock ?? 50,
    }));
  }
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const byLabel = new Map();
    for (const v of product.variants) {
      const label = v.sizeLabel || v.label || "A4";
      if (!byLabel.has(label)) {
        byLabel.set(label, {
          label,
          price: v.price,
          originalPrice: v.originalPrice,
          stock: v.stock ?? 50,
        });
      }
    }
    const list = [...byLabel.values()];
    if (list.length) return list;
  }
  return [
    { label: "A4", price: minP, originalPrice: origP, stock: 50 },
    { label: "A3", price: Number(minP) + 400, originalPrice: origP ? Number(origP) + 400 : null, stock: 50 },
    { label: "A2", price: Number(minP) + 900, originalPrice: origP ? Number(origP) + 900 : null, stock: 50 },
  ];
}

export function parseProductImageList(product) {
  if (!product?.images) return [];
  if (Array.isArray(product.images)) return product.images.filter(Boolean);
  try {
    const parsed = JSON.parse(product.images);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function buildAnimeFrameFormData({
  formData,
  animeSeries,
  frameIsActive,
  frameReturnExchangeInfo,
  frameSizes,
  existingImages,
  newImageFiles,
  beforeFile,
  afterFile,
  beforePreviewUrl,
  afterPreviewUrl,
  removeBeforeImage,
  removeAfterImage,
  selectedCategories,
}) {
  const fd = new FormData();
  fd.append("name", formData.name.trim());
  fd.append("animeSeries", animeSeries.trim());
  fd.append("price", formData.price);
  if (formData.originalPrice) fd.append("originalPrice", formData.originalPrice);
  fd.append("badge", (formData.badge || "").trim());
  fd.append("isActive", frameIsActive);
  fd.append("showHardprintVideo", formData.showHardprintVideo);
  if (formData.showHardprintVideo) {
    fd.append("hardprintVideoUrl", formData.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL);
  }
  fd.append("description", (formData.description || "").trim());
  fd.append("returnExchangeInfo", (frameReturnExchangeInfo || "").trim());

  const keywordsArr = (formData.keywords || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  fd.append("keywords", JSON.stringify(keywordsArr));

  fd.append("existingImages", JSON.stringify(existingImages || []));
  newImageFiles.forEach((file) => fd.append("images", file));

  if (beforeFile) {
    fd.append("beforeImage", beforeFile);
  } else if (removeBeforeImage) {
    fd.append("removeBeforeImage", "true");
  } else if (beforePreviewUrl && !beforePreviewUrl.startsWith("blob:")) {
    fd.append("beforeImageUrl", beforePreviewUrl);
  }

  if (afterFile) {
    fd.append("afterImage", afterFile);
  } else if (removeAfterImage) {
    fd.append("removeAfterImage", "true");
  } else if (afterPreviewUrl && !afterPreviewUrl.startsWith("blob:")) {
    fd.append("afterImageUrl", afterPreviewUrl);
  }

  fd.append("sizes", JSON.stringify(frameSizes));

  const shopCategoryIds = (selectedCategories || [])
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id) && id > 0 && id < 100000);
  if (shopCategoryIds.length) {
    fd.append("categoryIds", JSON.stringify(shopCategoryIds));
  }

  fd.append("isCustomizable", Boolean(formData.isCustomizable));
  fd.append("customizationLabel", (formData.customizationLabel || "").trim());
  fd.append(
    "customizationSettings",
    JSON.stringify(formData.customizationSettings || { enabled: false })
  );

  return fd;
}