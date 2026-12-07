export const CUSTOM_FRAME_PRODUCT_NAME = "Customize Your Own Frame";

export function isCustomizeYourOwnFrameProduct(product) {
  if (!product) return false;
  return (product.name || "").trim().toLowerCase() === CUSTOM_FRAME_PRODUCT_NAME.toLowerCase();
}