import { useEffect, useMemo, useRef } from "react";
import BeforeAfterSlider from "../BeforeAfterSlider";
import AdminSortableImageGallery from "./AdminSortableImageGallery";
import {
  appendFilesToGalleryOrder,
  materializeGalleryOrder,
  removeGalleryEntry,
  resolveGalleryOrder,
} from "../../utils/adminGalleryOrder";

/**
 * Frame-only fields used inside the unified ProductForm (gallery, sizes, visibility).
 */
export default function AdminFrameProductFields({
  frameSizes,
  setFrameSizes,
  frameExistingImages,
  setFrameExistingImages,
  frameNewImageFiles,
  setFrameNewImageFiles,
  frameGalleryOrder,
  setFrameGalleryOrder,
  frameIsActive,
  setFrameIsActive,
  returnExchangeInfo,
  onReturnExchangeChange,
  beforePreviewUrl,
  afterPreviewUrl,
  beforeInputRef,
  afterInputRef,
  onBeforeChange,
  onAfterChange,
  onClearBefore,
  onClearAfter,
  productName,
  imageError,
}) {
  const fileInputRef = useRef(null);
  const newPreviews = useMemo(
    () => frameNewImageFiles.map((f) => URL.createObjectURL(f)),
    [frameNewImageFiles]
  );

  useEffect(
    () => () => {
      newPreviews.forEach((url) => URL.revokeObjectURL(url));
    },
    [newPreviews]
  );

  const updateSize = (index, patch) => {
    setFrameSizes((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const appendFiles = (files) => {
    if (!files.length) return;
    setFrameNewImageFiles((prevFiles) => {
      const nextFiles = [...prevFiles, ...files];
      setFrameGalleryOrder((prevOrder) =>
        appendFilesToGalleryOrder(prevOrder, frameExistingImages, prevFiles, files)
      );
      return nextFiles;
    });
  };

  const commitGalleryOrder = (order) => {
    const { existingUrls, newFiles, galleryOrder: nextOrder } = materializeGalleryOrder(
      order,
      frameExistingImages,
      frameNewImageFiles
    );
    setFrameExistingImages(existingUrls);
    setFrameNewImageFiles(newFiles);
    setFrameGalleryOrder(nextOrder);
  };

  const handleRemoveEntry = (entry) => {
    setFrameGalleryOrder((order) => removeGalleryEntry(order, entry));
    if (entry.kind === "existing") {
      setFrameExistingImages((prev) => {
        const next = [...prev];
        next.splice(entry.index, 1);
        return next;
      });
      return;
    }
    setFrameNewImageFiles((prev) => {
      const next = [...prev];
      next.splice(entry.index, 1);
      return next;
    });
  };

  const displayOrder = useMemo(
    () => resolveGalleryOrder(frameGalleryOrder, frameExistingImages, frameNewImageFiles),
    [frameGalleryOrder, frameExistingImages, frameNewImageFiles]
  );

  const hasImages = displayOrder.length > 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold mb-2" style={{ color: "var(--foreground)" }}>
            Store visibility
          </label>
          <button
            type="button"
            onClick={() => setFrameIsActive((v) => !v)}
            className={`w-full py-2.5 px-3 rounded-lg border text-sm font-bold transition-colors ${
              frameIsActive
                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                : "bg-gray-100 border-gray-300 text-gray-600"
            }`}
          >
            {frameIsActive ? "Active (visible on storefront)" : "Inactive (hidden)"}
          </button>
        </div>
      </div>

      <div className="space-y-3 p-4 rounded-xl border-2" style={{ borderColor: "var(--border)", backgroundColor: "var(--muted)" }}>
        <div className="flex items-center justify-between gap-2">
          <label className="block text-sm font-semibold" style={{ color: "var(--foreground)" }}>
            Frame gallery images *
          </label>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs font-bold text-blue-600 hover:underline"
          >
            + Add images
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length) appendFiles(files);
            e.target.value = "";
          }}
        />

        {hasImages ? (
          <AdminSortableImageGallery
            galleryOrder={displayOrder}
            onGalleryOrderChange={commitGalleryOrder}
            resolveSrc={(entry) =>
              entry.kind === "existing"
                ? frameExistingImages[entry.index]
                : newPreviews[entry.index]
            }
            onRemoveEntry={handleRemoveEntry}
          />
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed rounded-xl p-6 text-center text-sm text-gray-600 hover:border-gray-400 transition-colors"
            style={{ borderColor: "var(--border)" }}
          >
            Click to upload frame product images
          </button>
        )}
        {imageError ? <p className="text-xs text-red-500">{imageError}</p> : null}
      </div>

      <div className="rounded-xl border-2 border-amber-200 bg-amber-50/40 p-4 space-y-3">
        <p className="text-sm font-bold text-amber-950">Frame sizes &amp; stock *</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse min-w-[480px]">
            <thead>
              <tr className="border-b border-amber-200 text-xs uppercase tracking-wide text-amber-900">
                <th className="py-2 pr-2">Size</th>
                <th className="py-2 pr-2">Price (₹)</th>
                <th className="py-2 pr-2">MRP (₹)</th>
                <th className="py-2">Stock</th>
              </tr>
            </thead>
            <tbody>
              {frameSizes.map((row, index) => (
                <tr key={row.label} className="border-b border-amber-100/80">
                  <td className="py-2 pr-2 font-semibold">{row.label}</td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      min="0"
                      value={row.price}
                      onChange={(e) => updateSize(index, { price: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      min="0"
                      value={row.originalPrice ?? ""}
                      onChange={(e) =>
                        updateSize(index, {
                          originalPrice: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </td>
                  <td className="py-2">
                    <input
                      type="number"
                      min="0"
                      value={row.stock}
                      onChange={(e) => updateSize(index, { stock: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2" style={{ color: "var(--foreground)" }}>
          Return &amp; exchange information
        </label>
        <textarea
          rows={4}
          value={returnExchangeInfo}
          onChange={(e) => onReturnExchangeChange(e.target.value)}
          className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
        />
      </div>

      {beforePreviewUrl && afterPreviewUrl ? (
        <div className="pt-2">
          <p className="text-xs font-bold text-amber-900 mb-2">Before / after slider preview</p>
          <div className="max-w-xs">
            <BeforeAfterSlider
              beforeImage={beforePreviewUrl}
              afterImage={afterPreviewUrl}
              productName={productName}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}