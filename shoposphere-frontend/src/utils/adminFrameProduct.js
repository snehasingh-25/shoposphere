import { DEFAULT_HARDPRINT_VIDEO_URL } from "../constants/hardprintVideo";
import { buildImageOrderSubmitPayload, resolveGalleryOrder } from "./adminGalleryOrder";
import { resolveSubmitCategoryIds } from "./adminCategoryIds";

export const DEFAULT_FRAME_RETURN_EXCHANGE =
  "7-Day Safe Delivery & Replacement Guarantee. If your frame arrives damaged or with any acrylic flaw, we provide instant free replacement.";

export const DEFAULT_FRAME_SIZES = [
  { label: "A4", price: 599, originalPrice: 1299, stock: 50 },
  { label: "A3", price: 899, originalPrice: 1699, stock: 50 },
];

function withoutA2Size(rows) {
  return rows.filter((s) => String(s.label || s.sizeLabel || "").toUpperCase() !== "A2");
}

export function frameSizesFromProduct(product) {
  if (!product) return DEFAULT_FRAME_SIZES.map((s) => ({ ...s }));
  const minP = product.minPrice ?? product.price ?? product.variants?.[0]?.price ?? 599;
  const origP = product.originalPrice ?? "";
  if (Array.isArray(product.sizes) && product.sizes.length > 0) {
    return withoutA2Size(
      product.sizes.map((s) => ({
        label: s.label || s.sizeLabel,
        price: s.price,
        originalPrice: s.originalPrice,
        stock: s.stock ?? 50,
      }))
    );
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
    const list = withoutA2Size([...byLabel.values()]);
    if (list.length) return list;
  }
  return [
    { label: "A4", price: minP, originalPrice: origP, stock: 50 },
    { label: "A3", price: 899, originalPrice: origP ? Number(origP) + 300 : null, stock: 50 },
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
  galleryOrder,
  beforeFile,
  afterFile,
  beforePreviewUrl,
  afterPreviewUrl,
  removeBeforeImage,
  removeAfterImage,
  selectedCategories,
  browsableCategories = [],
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
  fd.append(
    "showFrameSizeOptions",
    formData.showFrameSizeOptions !== false ? "true" : "false"
  );
  fd.append("description", (formData.description || "").trim());
  fd.append("returnExchangeInfo", (frameReturnExchangeInfo || "").trim());

  const keywordsArr = (formData.keywords || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  fd.append("keywords", JSON.stringify(keywordsArr));

  const order = resolveGalleryOrder(
    galleryOrder,
    existingImages || [],
    newImageFiles || []
  );
  const { imageOrder, filesInOrder } = buildImageOrderSubmitPayload(
    order,
    existingImages || [],
    newImageFiles || []
  );
  fd.append("existingImages", JSON.stringify(existingImages || []));
  if (imageOrder.length) {
    fd.append("imageOrder", JSON.stringify(imageOrder));
  }
  filesInOrder.forEach((file) => fd.append("images", file));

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

  const shopCategoryIds = resolveSubmitCategoryIds(selectedCategories || [], browsableCategories);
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