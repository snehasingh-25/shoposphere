import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { API } from "../api";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import {
  buildFrameCustomMessage,
  deriveFrameCustomizationSizes,
  formatDeliveryEta,
  pickCustomizationCartVariant,
  pickDefaultFrameSizeLabel,
} from "../utils/frameCustomizationMessage";
import { productBelongsToMagicJewellery } from "../utils/frameCategoryHero";
import { normalizeCustomizationSettings } from "../utils/customization";
import { optimizeCloudinaryUrl } from "../utils/imageUrl";

const ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
const TEXT_MAX = 80;
const WHATSAPP_MIN = 10;
const WHATSAPP_MAX = 15;

function InfoHint({ title }) {
  return (
    <span title={title} className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-neutral-400 text-[10px] font-bold text-neutral-500 cursor-help">
      i
    </span>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-red-600" role="alert">
      <span className="inline-block h-3.5 w-3.5 rounded-full bg-red-600 text-white text-[9px] leading-[14px] text-center">!</span>
      {message}
    </p>
  );
}

export default function ProductCustomizationModal({
  open,
  onClose,
  product,
  onAddToWishlist,
  isWishlisted = false,
  maxQuantity = 99,
}) {
  const { addToCart } = useCart();
  const toast = useToast();
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const [frameDesigns, setFrameDesigns] = useState([]);
  const [selectedDesignId, setSelectedDesignId] = useState(null);
  const [sizeVariants, setSizeVariants] = useState([]);
  const [selectedSizeLabel, setSelectedSizeLabel] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [customText, setCustomText] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [errors, setErrors] = useState({});
  const [adding, setAdding] = useState(false);

  const hideFrameSizes = useMemo(() => {
    if (product?.isAnimeFrame && product?.showFrameSizeOptions === false) return true;
    return productBelongsToMagicJewellery(product);
  }, [product]);

  const showFrameDesignPicker = useMemo(() => {
    const settings = normalizeCustomizationSettings(product?.customizationSettings);
    return Boolean(settings?.showFrameDesign);
  }, [product?.customizationSettings]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open || !product) return;
    const sizes = deriveFrameCustomizationSizes(product, { hideFrameSizes });
    setSizeVariants(sizes);
    setSelectedSizeLabel(
      hideFrameSizes ? "" : pickDefaultFrameSizeLabel(sizes)
    );
    setQuantity(1);
    setUploadedImageUrl("");
    setLocalPreviewUrl("");
    setCustomText("");
    setWhatsapp("");
    setErrors({});

    const settings = normalizeCustomizationSettings(product?.customizationSettings);
    const loadDesigns = Boolean(settings?.showFrameDesign);
    if (!loadDesigns) {
      setFrameDesigns([]);
      setSelectedDesignId(null);
      return;
    }

    fetch(`${API}/anime-frame-designs`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setFrameDesigns(list);
        setSelectedDesignId(list[0]?.id ?? null);
      })
      .catch(() => {
        setFrameDesigns([]);
        setSelectedDesignId(null);
      });
  }, [open, product, hideFrameSizes]);

  const selectedDesign = useMemo(
    () => frameDesigns.find((d) => d.id === selectedDesignId) || frameDesigns[0],
    [frameDesigns, selectedDesignId]
  );

  const selectedSize = useMemo(
    () => sizeVariants.find((s) => s.label === selectedSizeLabel) || sizeVariants[0],
    [sizeVariants, selectedSizeLabel]
  );

  const cartVariant = useMemo(
    () => pickCustomizationCartVariant(product, selectedSize, hideFrameSizes),
    [product, selectedSize, hideFrameSizes]
  );

  const unitPrice = useMemo(() => {
    const hideSizes =
      (product?.isAnimeFrame && product?.showFrameSizeOptions === false) ||
      productBelongsToMagicJewellery(product);
    let base = Number(cartVariant?.price || product?.price || 0);
    if (
      hideSizes &&
      product?.frameBasePrice != null &&
      product.frameBasePrice !== "" &&
      Number.isFinite(Number(product.frameBasePrice))
    ) {
      base = Number(product.frameBasePrice);
    }
    const offset =
      showFrameDesignPicker && selectedDesign ? Number(selectedDesign.priceOffset || 0) : 0;
    return base + offset;
  }, [
    cartVariant?.price,
    product?.price,
    product?.frameBasePrice,
    product?.isAnimeFrame,
    product?.showFrameSizeOptions,
    product,
    selectedDesign,
    showFrameDesignPicker,
  ]);

  const previewImageUrl = localPreviewUrl || uploadedImageUrl;
  const hasUploadedPhoto = Boolean(previewImageUrl);
  const deliveryLabel = formatDeliveryEta(5);

  const validate = () => {
    const next = {};
    if (!hasUploadedPhoto || (!uploadedImageUrl && uploading)) {
      next.photo = "Provide a value for this field.";
    } else if (!uploadedImageUrl && localPreviewUrl) {
      next.photo = "Please wait for the upload to finish.";
    }
    if (showFrameDesignPicker) {
      if (frameDesigns.length === 0) {
        next.design = "No frame designs are configured yet. Add designs in admin.";
      } else if (!selectedDesignId) {
        next.design = "Select a frame design.";
      }
    }
    if (!hideFrameSizes && !selectedSize?.label) next.size = "Select a frame size.";
    if (hideFrameSizes && !cartVariant?.id) {
      next.size = "This product is not set up for checkout. Contact support.";
    }
    const wa = whatsapp.replace(/\D/g, "");
    if (wa.length < WHATSAPP_MIN) {
      next.whatsapp = `Enter at least ${WHATSAPP_MIN} digits for design approval on WhatsApp.`;
    } else if (wa.length > WHATSAPP_MAX) {
      next.whatsapp = `Use at most ${WHATSAPP_MAX} digits.`;
    }
    if (customText.length > TEXT_MAX) next.text = `Maximum ${TEXT_MAX} characters.`;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const uploadFile = async (file) => {
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const okMime = ["image/jpeg", "image/png", "image/webp"].includes(file.type) || ["jpg", "jpeg", "png", "webp"].includes(ext);
    if (!okMime) {
      setErrors((e) => ({ ...e, photo: "Upload JPG, JPEG, PNG, or WEBP only." }));
      toast.error("Unsupported image format");
      return;
    }
    setErrors((e) => ({ ...e, photo: undefined }));
    const blob = URL.createObjectURL(file);
    setLocalPreviewUrl(blob);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("customImage", file);
      const res = await fetch(`${API}/cart/customization-upload`, {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setUploadedImageUrl(data.imageUrl);
    } catch (err) {
      setErrors((e) => ({ ...e, photo: err.message || "Upload failed." }));
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const clearPhoto = () => {
    setUploadedImageUrl("");
    setLocalPreviewUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (replaceInputRef.current) replaceInputRef.current.value = "";
  };

  const handleAddToBasket = async () => {
    if (!validate()) {
      toast.error("Please complete all required customization fields.");
      return;
    }
    if (!product?.id || !cartVariant?.id) {
      toast.error("This product is not available for checkout right now.");
      return;
    }
    setAdding(true);
    try {
      const waDigits = whatsapp.replace(/\D/g, "");
      const customMessage = buildFrameCustomMessage({
        designName: showFrameDesignPicker ? selectedDesign?.name : null,
        designId: showFrameDesignPicker ? selectedDesign?.id : null,
        whatsapp: waDigits,
      });
      const ok = await addToCart(
        product,
        {
          id: cartVariant.id,
          sizeLabel: hideFrameSizes ? cartVariant.label : selectedSize?.label || cartVariant.label,
          price: unitPrice,
          originalPrice: cartVariant.originalPrice,
        },
        quantity,
        {
          customName: customText.trim() || null,
          customMessage,
          customImageUrl: uploadedImageUrl,
          customImageUrls: [uploadedImageUrl],
        }
      );
      if (ok) {
        onClose?.();
      }
    } finally {
      setAdding(false);
    }
  };

  if (!open || !product) return null;

  const content = (
    <div className="fixed inset-0 z-[120] flex flex-col bg-black/50 p-0 sm:p-4 md:p-6" role="dialog" aria-modal="true" aria-label="Customise product">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white shadow-2xl sm:mx-auto sm:max-h-[calc(100vh-3rem)] sm:w-full sm:max-w-lg sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-4 py-3 sm:px-6">
          <h2 className="text-lg font-bold text-neutral-900">Customise</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100"
            aria-label="Close"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6">
          <div className="min-w-0 space-y-4">
              {/* 1 — Upload photo */}
              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-sm font-bold text-neutral-900">Upload Photo</span>
                  <InfoHint title="Required. JPG, JPEG, PNG, or WEBP." />
                </div>
                <input ref={fileInputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => uploadFile(e.target.files?.[0])} />
                <input ref={replaceInputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => uploadFile(e.target.files?.[0])} />

                {!hasUploadedPhoto ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 py-5 transition hover:border-neutral-500 hover:bg-white"
                  >
                    <svg className="h-5 w-5 text-neutral-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    <span className="text-sm font-semibold text-neutral-900">Upload</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-neutral-200">
                      <img src={optimizeCloudinaryUrl(previewImageUrl, 160)} alt="" className="h-full w-full object-cover" />
                      {uploading ? (
                        <div className="absolute inset-0 grid place-items-center bg-black/40">
                          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                      <button type="button" onClick={() => replaceInputRef.current?.click()} className="rounded-md border border-neutral-200 px-2.5 py-1.5 hover:bg-neutral-50">
                        Replace
                      </button>
                      <button type="button" onClick={clearPhoto} className="rounded-md border border-neutral-200 px-2.5 py-1.5 text-red-600 hover:bg-red-50">
                        Delete
                      </button>
                    </div>
                  </div>
                )}
                <FieldError message={errors.photo} />
              </div>

              {/* 2 — Text */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <label htmlFor="custom-text" className="text-sm font-bold text-neutral-900">
                    Type Your Text <span className="font-semibold text-neutral-500">(optional)</span>
                  </label>
                  <InfoHint title="Add a name or short message only if you want it on the design (max 80 characters)." />
                </div>
                <input
                  id="custom-text"
                  type="text"
                  maxLength={TEXT_MAX}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  placeholder="e.g. name or short message"
                />
                <p className="text-[11px] text-neutral-500">
                  {customText.length}/{TEXT_MAX} characters
                </p>
                <FieldError message={errors.text} />
              </div>

              {/* 3 — WhatsApp */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <label htmlFor="whatsapp-approval" className="text-sm font-bold leading-snug text-neutral-900">
                    Give ACTIVE WhatsApp NUMBER for DESIGN APPROVAL ONLY
                  </label>
                  <InfoHint title="We contact you on WhatsApp only to approve your design before printing." />
                </div>
                <input
                  id="whatsapp-approval"
                  type="tel"
                  inputMode="numeric"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/[^\d+]/g, "").slice(0, WHATSAPP_MAX + 2))}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  placeholder="10-digit mobile number"
                />
                <p className="text-[11px] text-neutral-500">
                  {whatsapp.replace(/\D/g, "").length}/{WHATSAPP_MAX} characters (min. {WHATSAPP_MIN})
                </p>
                <FieldError message={errors.whatsapp} />
              </div>

              {!hideFrameSizes && sizeVariants.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-neutral-900">Frame size</span>
                    <InfoHint title="Size affects price and print dimensions." />
                  </div>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Frame size">
                    {sizeVariants.map((s) => {
                      const selected = selectedSizeLabel === s.label;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setSelectedSizeLabel(s.label)}
                          title={`${s.label} — ₹${Number(s.price).toLocaleString("en-IN")}`}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            selected
                              ? "border-neutral-900 bg-neutral-900 text-white"
                              : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500"
                          }`}
                        >
                          <span
                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                              selected ? "border-white bg-white" : "border-neutral-400 bg-white"
                            }`}
                            aria-hidden
                          >
                            {selected ? (
                              <svg className="h-2.5 w-2.5 text-neutral-900" viewBox="0 0 12 12" fill="currentColor">
                                <path d="M10.2 3.2 4.8 8.6 2 5.8l1-1 1.8 1.8 4.4-4.4 1 1z" />
                              </svg>
                            ) : null}
                          </span>
                          <span>
                            {s.label}{" "}
                            <span className={selected ? "text-white/90" : "text-neutral-500"}>
                              ₹{Number(s.price).toLocaleString("en-IN")}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <FieldError message={errors.size} />
                </div>
              ) : hideFrameSizes && errors.size ? (
                <FieldError message={errors.size} />
              ) : null}

              {showFrameDesignPicker ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-neutral-900">Frame design</span>
                    <InfoHint title="Design style may add to the base price." />
                  </div>
                  {frameDesigns.length === 0 ? (
                    <p className="text-xs text-neutral-600">
                      No frame designs yet. Create them under Admin → Anime frame designs.
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Frame design">
                    {frameDesigns.map((d) => {
                      const selected = selectedDesignId === d.id;
                      const priceLabel =
                        d.priceOffset > 0 ? `+₹${Number(d.priceOffset).toLocaleString("en-IN")}` : "Incl.";
                      return (
                        <button
                          key={d.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          title={d.description || d.name}
                          onClick={() => setSelectedDesignId(d.id)}
                          className={`inline-flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            selected
                              ? "border-neutral-900 bg-neutral-900 text-white"
                              : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500"
                          }`}
                        >
                          <span
                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                              selected ? "border-white bg-white" : "border-neutral-400 bg-white"
                            }`}
                            aria-hidden
                          >
                            {selected ? (
                              <svg className="h-2.5 w-2.5 text-neutral-900" viewBox="0 0 12 12" fill="currentColor">
                                <path d="M10.2 3.2 4.8 8.6 2 5.8l1-1 1.8 1.8 4.4-4.4 1 1z" />
                              </svg>
                            ) : null}
                          </span>
                          <span className="truncate">
                            {d.name}{" "}
                            <span className={selected ? "text-white/90" : "text-neutral-500"}>{priceLabel}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <FieldError message={errors.design} />
                </div>
              ) : null}
          </div>
        </div>

        <div className="shrink-0 border-t border-neutral-200 bg-white px-4 py-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-2xl font-bold text-neutral-900">₹{Number(unitPrice * quantity).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
              <p className="text-sm text-neutral-600">FREE delivery {deliveryLabel}</p>
              <p className="text-xs text-blue-700 mt-0.5">Buying multiple designs? Bundle offers may apply at checkout.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[280px]">
              <div className="flex items-center gap-3">
                <label htmlFor="custom-qty" className="text-sm font-semibold text-neutral-700 whitespace-nowrap">
                  Quantity:
                </label>
                <select
                  id="custom-qty"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium"
                >
                  {Array.from({ length: Math.min(maxQuantity, 10) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddToBasket}
                disabled={adding || uploading}
                className="w-full rounded-full bg-[#ffd814] py-3 text-sm font-bold text-neutral-900 shadow-sm hover:bg-[#f7ca00] disabled:opacity-60"
              >
                {adding ? "Adding…" : "Add to Basket"}
              </button>
              {onAddToWishlist ? (
                <button
                  type="button"
                  onClick={() => onAddToWishlist?.()}
                  className="w-full rounded-full border border-neutral-400 bg-white py-2.5 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  {isWishlisted ? "Saved to List" : "Add to List"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}