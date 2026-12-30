import { useEffect, useMemo, useRef, useState } from "react";
import { API } from "../../api";
import VideoUpload from "./VideoUpload";
import InstagramEmbedInput from "./InstagramEmbedInput";
import BeforeAfterImageFields from "./BeforeAfterImageFields";
import { useToast } from "../../context/ToastContext";
import { PRODUCT_HIGHLIGHT_FIELDS } from "../../utils/productDetailHelpers";
import { DEFAULT_CUSTOMIZATION_SETTINGS, createDefaultCustomizationSettings, normalizeCustomizationSettings } from "../../utils/customization";
import { DEFAULT_HARDPRINT_VIDEO_URL, HARDPRINT_VIDEO_OPTIONS } from "../../constants/hardprintVideo";
import AdminFrameProductFields from "./AdminFrameProductFields";
import AdminSortableImageGallery from "./AdminSortableImageGallery";
import {
  appendFilesToGalleryOrder,
  buildGalleryOrder,
  buildImageOrderSubmitPayload,
  materializeGalleryOrder,
  reorderImagePreviews,
  resolveGalleryOrder,
} from "../../utils/adminGalleryOrder";
import { buildOptimisticFrameProduct, buildOptimisticShopProduct } from "../../utils/adminOptimisticProduct";
import {
  buildAnimeFrameFormData,
  DEFAULT_FRAME_RETURN_EXCHANGE,
  DEFAULT_FRAME_SIZES,
  frameSizesFromProduct,
  parseProductImageList,
} from "../../utils/adminFrameProduct";
import {
  isMagicJewelleryCategory,
  productBelongsToMagicJewellery,
} from "../../utils/frameCategoryHero";
import { resolveSubmitCategoryIds } from "../../utils/adminCategoryIds";

function dedupeAdminBrowsableCategories(categories) {
  const bySlug = new Map();
  const score = (cat) => {
    let s = 0;
    if (cat?.animeCategoryId != null) s += 8;
    if (Array.isArray(cat?.children) && cat.children.length > 0) s += 4;
    if (cat?.isAnimeCategory) s += 2;
    if (Number(cat?.id) >= 100000) s += 1;
    return s;
  };
  for (const c of categories || []) {
    const slug = String(c?.slug || "").toLowerCase().trim();
    if (!slug) continue;
    const prev = bySlug.get(slug);
    if (!prev || score(c) > score(prev)) bySlug.set(slug, c);
  }
  return [...bySlug.values()];
}

// Treat as "edit" only when product has a valid id (duplicate passes product with id null/undefined)
const isEditProduct = (p) => p && (p.id != null && p.id !== "");
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];
/** Single-SKU label when jewellery (or similar) has no apparel sizes selected. */
const DEFAULT_COLOR_ONLY_SIZE = "ONE SIZE";

function sizeLabelsForVariantBlock(block, { allowDefaultSize = false } = {}) {
  const stocks = block.sizeStocks || {};
  const selected = Object.keys(stocks).filter((size) => Object.prototype.hasOwnProperty.call(stocks, size));
  if (selected.length > 0) return selected;
  if (allowDefaultSize) return [DEFAULT_COLOR_ONLY_SIZE];
  return [];
}

function emptyHighlightFormFields() {
  return {
    materialComposition: "",
    pattern: "",
    fitType: "",
    sleeveType: "",
    collarStyle: "",
    lengthDetail: "",
    countryOfOrigin: "",
  };
}

function emptyCustomizationSettings() {
  return createDefaultCustomizationSettings();
}

function customizationSettingsFromProduct(product) {
  const parsed = normalizeCustomizationSettings(product?.customizationSettings);
  if (parsed) return { ...parsed, allowedImageTypes: [...parsed.allowedImageTypes] };
  if (product?.isCustomizable) {
    return {
      ...DEFAULT_CUSTOMIZATION_SETTINGS,
      allowedImageTypes: [...DEFAULT_CUSTOMIZATION_SETTINGS.allowedImageTypes],
      enabled: true,
    };
  }
  return emptyCustomizationSettings();
}

function categoryIdsFromProduct(product) {
  if (!product) return [];
  if (Array.isArray(product.categories) && product.categories.length > 0) {
    const ids = product.categories
      .map((pc) => {
        if (pc == null) return null;
        const raw = pc.categoryId ?? pc.category?.id ?? pc.id;
        const n = Number(raw);
        return Number.isFinite(n) && n > 0 ? n : null;
      })
      .filter((id) => id != null);
    if (ids.length) return [...new Set(ids)];
  }
  if (product.categoryId != null) {
    const n = Number(product.categoryId);
    return Number.isFinite(n) && n > 0 ? [n] : [];
  }
  return [];
}

function highlightFormFieldsFromProduct(product) {
  if (!product) return emptyHighlightFormFields();
  return {
    materialComposition: product.materialComposition ?? "",
    pattern: product.pattern ?? "",
    fitType: product.fitType ?? "",
    sleeveType: product.sleeveType ?? "",
    collarStyle: product.collarStyle ?? "",
    lengthDetail: product.lengthDetail ?? "",
    countryOfOrigin: product.countryOfOrigin ?? "",
  };
}

function parseColorImageUrls(color) {
  if (!color) return [];
  if (Array.isArray(color.photoUrls)) {
    return color.photoUrls.map((u) => String(u || "").trim()).filter(Boolean);
  }
  if (typeof color.photoUrl === "string") {
    const raw = color.photoUrl.trim();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u || "").trim()).filter(Boolean);
      }
    } catch {
      // legacy single URL value
    }
    return [raw];
  }
  return [];
}

function updateCustomizationSettings(setFormData, patch) {
  setFormData((prev) => ({
    ...prev,
    customizationSettings: {
      ...(prev.customizationSettings || emptyCustomizationSettings()),
      ...patch,
    },
  }));
}

function toggleAllowedImageType(setFormData, type, checked) {
  setFormData((prev) => {
    const current = prev.customizationSettings || emptyCustomizationSettings();
    const nextTypes = new Set(current.allowedImageTypes || []);
    if (checked) nextTypes.add(type);
    else nextTypes.delete(type);
    return {
      ...prev,
      customizationSettings: {
        ...current,
        allowedImageTypes: [...nextTypes],
      },
    };
  });
}

export default function ProductForm({ product, categories, animeCategories = [], onSave, onCancel }) {
  const toast = useToast();
  const isEdit = isEditProduct(product);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    badge: "",
    isNew: false,
    isTrending: false,
    showHardprintVideo: false,
    hardprintVideoUrl: DEFAULT_HARDPRINT_VIDEO_URL,
    showFrameSizeOptions: true,
    isCustomizable: false,
    customizationLabel: "",
    customizationSettings: emptyCustomizationSettings(),
    originalPrice: "", // MRP for single-price products
    keywords: "",
    ...emptyHighlightFormFields(),
  });
  const [productVariants, setProductVariants] = useState([]);
  const [variantMode, setVariantMode] = useState("color");
  const [existingImages, setExistingImages] = useState([]);
  const [simpleNewImages, setSimpleNewImages] = useState([]);
  const [simpleImagePreviews, setSimpleImagePreviews] = useState([]);
  const [simpleGalleryOrder, setSimpleGalleryOrder] = useState([]);
  const [variantImageDropActiveId, setVariantImageDropActiveId] = useState(null);
  const [videos, setVideos] = useState([]);
  const [existingVideos, setExistingVideos] = useState([]);
  const [instagramEmbeds, setInstagramEmbeds] = useState([]);
  const [beforeFile, setBeforeFile] = useState(null);
  const [afterFile, setAfterFile] = useState(null);
  const [beforePreviewUrl, setBeforePreviewUrl] = useState("");
  const [afterPreviewUrl, setAfterPreviewUrl] = useState("");
  const [removeBeforeImage, setRemoveBeforeImage] = useState(false);
  const [removeAfterImage, setRemoveAfterImage] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [animeSeries, setAnimeSeries] = useState("");
  const [frameIsActive, setFrameIsActive] = useState(true);
  const [frameReturnExchangeInfo, setFrameReturnExchangeInfo] = useState(DEFAULT_FRAME_RETURN_EXCHANGE);
  const [frameSizes, setFrameSizes] = useState(() => DEFAULT_FRAME_SIZES.map((s) => ({ ...s })));
  const [frameExistingImages, setFrameExistingImages] = useState([]);
  const [frameNewImageFiles, setFrameNewImageFiles] = useState([]);
  const [frameGalleryOrder, setFrameGalleryOrder] = useState([]);
  const [frameImageError, setFrameImageError] = useState("");
  const [showAddAnimeCatInput, setShowAddAnimeCatInput] = useState(false);
  const [newAnimeCatName, setNewAnimeCatName] = useState("");
  const [creatingAnimeCat, setCreatingAnimeCat] = useState(false);
  const [localAnimeCategories, setLocalAnimeCategories] = useState(animeCategories);
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [descriptionLanguage, setDescriptionLanguage] = useState("English");
  const formRef = useRef(null);
  const variantImageInputRefs = useRef({});
  const isSubmittingRef = useRef(false);
  const initialSnapshotRef = useRef("");

  const resetFormToCreateDefaults = () => {
    setFormData({
      name: "",
      description: "",
      price: "",
      badge: "",
      isNew: false,
      isTrending: false,
      showHardprintVideo: false,
      hardprintVideoUrl: DEFAULT_HARDPRINT_VIDEO_URL,
      showFrameSizeOptions: true,
      isCustomizable: false,
      customizationLabel: "",
      customizationSettings: emptyCustomizationSettings(),
      originalPrice: "",
      keywords: "",
      ...emptyHighlightFormFields(),
    });
    setProductVariants([]);
    setExistingImages([]);
    setSimpleNewImages([]);
    setSimpleImagePreviews([]);
    setSimpleGalleryOrder([]);
    setSelectedCategories([]);
    setVariantImageDropActiveId(null);
    setVideos([]);
    setExistingVideos([]);
    setInstagramEmbeds([]);
    setBeforeFile(null);
    setAfterFile(null);
    setBeforePreviewUrl("");
    setAfterPreviewUrl("");
    setRemoveBeforeImage(false);
    setRemoveAfterImage(false);
    setAnimeSeries("");
    setFrameIsActive(true);
    setFrameReturnExchangeInfo(DEFAULT_FRAME_RETURN_EXCHANGE);
    setFrameSizes(DEFAULT_FRAME_SIZES.map((s) => ({ ...s })));
    setFrameExistingImages([]);
    setFrameNewImageFiles([]);
    setFrameGalleryOrder([]);
    setFrameImageError("");
    initialSnapshotRef.current = "";
  };

  const clearFormAfterSubmit = () => {
    resetFormToCreateDefaults();
  };

  const dispatchOptimisticSave = (optimisticProduct, isEditMode, savePromise) => {
    onSave?.({
      phase: "optimistic",
      product: optimisticProduct,
      isEdit: isEditMode,
      savePromise: savePromise.then(async (res) => {
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok, data };
      }),
    });
    clearFormAfterSubmit();
  };

  useEffect(() => {
    setLocalAnimeCategories(Array.isArray(animeCategories) ? animeCategories : []);
  }, [animeCategories]);

  const browsableCategories = useMemo(() => {
    const list = Array.isArray(categories) ? [...categories] : [];
    return dedupeAdminBrowsableCategories(
      list.filter((c) => c?.id != null && c.slug !== "anime-frames" && c.slug !== "frames")
    ).sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
  }, [categories]);

  useEffect(() => {
    if (!browsableCategories.length) return;
    const slugToCanonicalId = new Map(
      browsableCategories.map((c) => [String(c.slug || "").toLowerCase().trim(), Number(c.id)])
    );
    const allCats = Array.isArray(categories) ? categories : [];
    setSelectedCategories((prev) => {
      const next = [];
      const seenSlugs = new Set();
      for (const rawId of prev) {
        const cat =
          browsableCategories.find((c) => Number(c.id) === Number(rawId)) ||
          allCats.find((c) => Number(c.id) === Number(rawId));
        const slug = String(cat?.slug || "").toLowerCase().trim();
        if (slug && slugToCanonicalId.has(slug)) {
          if (seenSlugs.has(slug)) continue;
          seenSlugs.add(slug);
          next.push(slugToCanonicalId.get(slug));
          continue;
        }
        const id = Number(rawId);
        if (Number.isFinite(id) && !next.includes(id)) next.push(id);
      }
      if (next.length === prev.length && next.every((id, i) => Number(id) === Number(prev[i]))) {
        return prev;
      }
      return next;
    });
  }, [browsableCategories, categories]);

  const selectedCategoryObjects = useMemo(
    () =>
      browsableCategories.filter((c) =>
        selectedCategories.some((id) => Number(id) === Number(c.id))
      ),
    [browsableCategories, selectedCategories]
  );

  const selectedFrameMainAnimeIds = useMemo(() => {
    const ids = [];
    for (const c of selectedCategoryObjects) {
      if (c.animeCategoryId) {
        ids.push(Number(c.animeCategoryId));
        continue;
      }
      if (!c.isAnimeCategory && !isMagicJewelleryCategory(c)) continue;
      const slug = String(c.slug || "").toLowerCase().trim();
      const parentAnime = localAnimeCategories.find(
        (ac) => ac.parentId == null && String(ac.slug || "").toLowerCase().trim() === slug
      );
      if (parentAnime?.id) ids.push(Number(parentAnime.id));
    }
    return [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  }, [selectedCategoryObjects, localAnimeCategories]);

  const hasMagicJewelleryContext = useMemo(() => {
    if (product && productBelongsToMagicJewellery(product)) return true;
    return selectedCategoryObjects.some((c) => isMagicJewelleryCategory(c));
  }, [product, selectedCategoryObjects]);

  const frameSubCategoryOptions = useMemo(() => {
    const subs = localAnimeCategories.filter((c) => c.parentId != null);
    const scoped =
      selectedFrameMainAnimeIds.length > 0
        ? subs.filter((c) => selectedFrameMainAnimeIds.includes(c.parentId))
        : hasMagicJewelleryContext
          ? subs.filter((c) => {
              const parent = localAnimeCategories.find((p) => p.id === c.parentId);
              return parent && isMagicJewelleryCategory(parent);
            })
          : [];
    const names = scoped.map((c) => c.name?.trim()).filter(Boolean);
    return [...new Set(names)].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [localAnimeCategories, selectedFrameMainAnimeIds, hasMagicJewelleryContext]);

  const isFrameFlow = useMemo(() => {
    if (hasMagicJewelleryContext) return false;
    if (isEdit) return Boolean(product?.isAnimeFrame);
    const hasFrameBrowseCategory = selectedCategoryObjects.some((c) => c.isAnimeCategory);
    return hasFrameBrowseCategory || Boolean(animeSeries?.trim());
  }, [isEdit, product?.isAnimeFrame, selectedCategoryObjects, animeSeries, hasMagicJewelleryContext]);

  const snapshot = useMemo(() => {
    return JSON.stringify({
      formData,
      productVariants: productVariants.map((v) => ({
        colorName: v.colorName,
        colorHex: v.colorHex,
        imageCount: (v.images?.length || 0) + (v.existingImages?.length || 0),
        sizeStocks: v.sizeStocks || {},
      })),
      existingImages,
      selectedCategories,
      // For new images, treat any selection as "dirty"
      imagesSelectedCount: productVariants.reduce((sum, v) => sum + (v.images?.length || 0), 0),
    });
  }, [formData, productVariants, existingImages, selectedCategories]);

  const isDirty = initialSnapshotRef.current !== "" && snapshot !== initialSnapshotRef.current;

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name || "",
        description: product.description || "",
        price:
          product.isAnimeFrame && product.frameBasePrice != null
            ? String(product.frameBasePrice)
            : Array.isArray(product.variants) && product.variants.length > 0 && product.variants[0].price != null
            ? String(product.variants[0].price)
            : product?.sizes?.[0]?.price != null
            ? String(product.sizes[0].price)
            : product.frameBasePrice != null
            ? String(product.frameBasePrice)
            : "",
        badge: product.badge || "",
        isNew: product.isNew || false,
        isTrending: product.isTrending || false,
        showHardprintVideo: Boolean(product.showHardprintVideo),
        showFrameSizeOptions: product.showFrameSizeOptions !== false,
        hardprintVideoUrl: product.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL,
        isCustomizable: product.isCustomizable || false,
        customizationLabel: product.customizationLabel || "",
        customizationSettings: customizationSettingsFromProduct(product),
        originalPrice: product.originalPrice != null ? String(product.originalPrice) : "",
        keywords: product.keywords ? (Array.isArray(product.keywords) ? product.keywords.join(", ") : product.keywords) : "",
        ...highlightFormFieldsFromProduct(product),
      });
      const colorRows = Array.isArray(product.colors) ? product.colors : [];
      const variantRows = Array.isArray(product.variants) ? product.variants : [];
      const grouped = new Map();

      for (const color of colorRows) {
        const parsedImages = parseColorImageUrls(color);
        grouped.set(`color-${color.id}`, {
          id: `color-${color.id}`,
          colorId: color.id,
          colorName: color.name || "",
          colorHex: color.hexCode || "#000000",
          images: [],
          imagePreviews: [],
          existingImages: parsedImages,
          galleryOrder: buildGalleryOrder(parsedImages, []),
          sizeStocks: {},
          collapsed: false,
        });
      }

      for (const v of variantRows) {
        const key = v?.colorId != null ? `color-${v.colorId}` : `no-color-${v.sizeLabel || v.id}`;
        if (!grouped.has(key)) {
          const parsedImages = parseColorImageUrls(v?.color);
          grouped.set(key, {
            id: key,
            colorId: v?.colorId ?? null,
            colorName: v?.color?.name || "",
            colorHex: v?.color?.hexCode || "#000000",
            images: [],
            imagePreviews: [],
            existingImages: parsedImages,
            galleryOrder: buildGalleryOrder(parsedImages, []),
            sizeStocks: {},
            collapsed: false,
          });
        }
        const normalizedSize = String(v?.sizeLabel || "").trim().toUpperCase();
        if (
          normalizedSize &&
          (SIZE_OPTIONS.includes(normalizedSize) || normalizedSize === DEFAULT_COLOR_ONLY_SIZE)
        ) {
          grouped.get(key).sizeStocks[normalizedSize] = String(v?.stock ?? 0);
        }
      }

      const variantBlocks = [...grouped.values()];
      setProductVariants(variantBlocks);
      const productLevelImages = product.images || [];
      setExistingImages(productLevelImages);
      setSimpleNewImages([]);
      setSimpleImagePreviews([]);
      setSimpleGalleryOrder(
        variantBlocks.length === 0 ? buildGalleryOrder(productLevelImages, []) : []
      );
      setExistingVideos(product.videos && Array.isArray(product.videos) ? product.videos : []);
      setInstagramEmbeds(product.instagramEmbeds && Array.isArray(product.instagramEmbeds) ? product.instagramEmbeds : []);
      setBeforeFile(null);
      setAfterFile(null);
      setBeforePreviewUrl(product.beforeImage || "");
      setAfterPreviewUrl(product.afterImage || "");
      setRemoveBeforeImage(false);
      setRemoveAfterImage(false);
      setSelectedCategories(categoryIdsFromProduct(product));

      const isWallArtFrameProduct =
        product.isAnimeFrame && !productBelongsToMagicJewellery(product);

      if (isWallArtFrameProduct) {
        setAnimeSeries(product.animeSeries || "");
        setFrameIsActive(product.isActive !== false);
        setFrameReturnExchangeInfo(product.returnExchangeInfo || DEFAULT_FRAME_RETURN_EXCHANGE);
        setFrameSizes(frameSizesFromProduct(product));
        const frameImages = parseProductImageList(product);
        setFrameExistingImages(frameImages);
        setFrameNewImageFiles([]);
        setFrameGalleryOrder(buildGalleryOrder(frameImages, []));
        setProductVariants([]);
      } else if (product.isAnimeFrame && productBelongsToMagicJewellery(product)) {
        setAnimeSeries(product.animeSeries || "");
        setFrameIsActive(product.isActive !== false);
        setFrameReturnExchangeInfo(product.returnExchangeInfo || DEFAULT_FRAME_RETURN_EXCHANGE);
        setFrameSizes(DEFAULT_FRAME_SIZES.map((s) => ({ ...s })));
        setFrameExistingImages([]);
        setFrameNewImageFiles([]);
        setFrameGalleryOrder([]);
      } else {
        setAnimeSeries("");
        setFrameIsActive(true);
        setFrameReturnExchangeInfo(DEFAULT_FRAME_RETURN_EXCHANGE);
        setFrameSizes(DEFAULT_FRAME_SIZES.map((s) => ({ ...s })));
        setFrameExistingImages([]);
        setFrameNewImageFiles([]);
        setFrameGalleryOrder([]);
      }
    } else {
      resetFormToCreateDefaults();
    }

    // snapshot after state settles
    setTimeout(() => {
      initialSnapshotRef.current = JSON.stringify({
        formData: product
          ? {
              name: product.name || "",
              description: product.description || "",
              price:
                Array.isArray(product?.variants) && product.variants.length > 0 && product.variants[0]?.price != null
                  ? String(product.variants[0].price)
                  : product?.sizes?.[0]?.price != null
                  ? String(product.sizes[0].price)
                  : "",
              badge: product.badge || "",
              isNew: product.isNew || false,
              isTrending: product.isTrending || false,
              showHardprintVideo: Boolean(product.showHardprintVideo),
        showFrameSizeOptions: product.showFrameSizeOptions !== false,
              hardprintVideoUrl: product.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL,
              isCustomizable: product.isCustomizable || false,
              customizationLabel: product.customizationLabel || "",
              customizationSettings: customizationSettingsFromProduct(product),
              originalPrice: product.originalPrice != null ? String(product.originalPrice) : "",
              keywords: product.keywords ? (Array.isArray(product.keywords) ? product.keywords.join(", ") : product.keywords) : "",
              ...highlightFormFieldsFromProduct(product),
            }
          : {
              name: "",
              description: "",
              price: "",
              badge: "",
              isNew: false,
              isTrending: false,
              showHardprintVideo: false,
              hardprintVideoUrl: DEFAULT_HARDPRINT_VIDEO_URL,
              isCustomizable: false,
              customizationLabel: "",
              customizationSettings: emptyCustomizationSettings(),
              originalPrice: "",
              keywords: "",
              ...emptyHighlightFormFields(),
            },
        sizes:
          product?.sizes && product.sizes.length > 0
            ? product.sizes.map((s) => ({ label: s.label, stock: s.stock ?? 0 }))
            : [],
        productVariants:
          Array.isArray(product?.colors)
            ? product.colors.map((c) => {
                const sizeStocks = {};
                (product.variants || [])
                  .filter((v) => v?.colorId === c.id)
                  .forEach((v) => {
                    const size = String(v?.sizeLabel || "").trim().toUpperCase();
                    if (
                      size &&
                      (SIZE_OPTIONS.includes(size) || size === DEFAULT_COLOR_ONLY_SIZE)
                    ) {
                      sizeStocks[size] = String(v?.stock ?? 0);
                    }
                  });
                return {
                  colorName: c?.name || "",
                  colorHex: c?.hexCode || "#000000",
                  sizeStocks,
                  galleryOrder: buildGalleryOrder(parseColorImageUrls(c), []),
                };
              })
            : [],
        existingImages: product?.images || [],
        existingVideos: product?.videos && Array.isArray(product.videos) ? product.videos : [],
        selectedCategories:
          product?.categories && product.categories.length > 0
            ? product.categories.map((pc) => pc.categoryId || pc.category?.id || pc.id)
            : product?.categoryId
            ? [product.categoryId]
            : [],
        imagesSelectedCount: 0,
      });
    }, 0);
  }, [product]);

  

  const handleCreateAnimeCategory = async () => {
    if (!newAnimeCatName.trim()) {
      toast.error("Please enter a sub category name");
      return;
    }
    if (selectedFrameMainAnimeIds.length === 0) {
      toast.error("Select a frame category above first, then add a sub category");
      return;
    }
    if (selectedFrameMainAnimeIds.length > 1) {
      toast.error("Select only one frame category when quick-adding a sub category");
      return;
    }
    setCreatingAnimeCat(true);
    try {
      const fd = new FormData();
      fd.append("name", newAnimeCatName.trim());
      fd.append("parentId", String(selectedFrameMainAnimeIds[0]));
      const res = await fetch(`${API}/anime-categories`, {
        method: "POST",
        body: fd,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to create sub category");
      }
      const created = await res.json();
      setLocalAnimeCategories((prev) => [...prev, created]);
      setAnimeSeries(created.name);
      setNewAnimeCatName("");
      setShowAddAnimeCatInput(false);
      toast.success(`Sub category "${created.name}" created`);
    } catch (e) {
      toast.error(e.message || "Failed to create sub category");
    } finally {
      setCreatingAnimeCat(false);
    }
  };

  const handleSubmitFrame = async () => {
    setFrameImageError("");
    if (!formData.name?.trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!(parseFloat(formData.price) > 0)) {
      toast.error("Please enter a valid base price");
      return;
    }
    if (!selectedCategoryObjects.some((c) => c.isAnimeCategory)) {
      toast.error("Select at least one frame category (e.g. Glow in Dark) in Categories");
      return;
    }
    if (!animeSeries.trim()) {
      toast.error("Please select a sub category for this frame product");
      return;
    }
    if (frameExistingImages.length === 0 && frameNewImageFiles.length === 0) {
      setFrameImageError("At least one gallery image is required");
      toast.error("Please upload at least one frame image");
      return;
    }

    isSubmittingRef.current = true;
    try {
      const body = buildAnimeFrameFormData({
        formData,
        animeSeries,
        frameIsActive,
        frameReturnExchangeInfo,
        frameSizes,
        existingImages: frameExistingImages,
        newImageFiles: frameNewImageFiles,
        galleryOrder: resolveGalleryOrder(
          frameGalleryOrder,
          frameExistingImages,
          frameNewImageFiles
        ),
        beforeFile,
        afterFile,
        beforePreviewUrl,
        afterPreviewUrl,
        removeBeforeImage,
        removeAfterImage,
        selectedCategories,
        browsableCategories,
      });

      const isFrameEdit = isEdit && product?.isAnimeFrame;
      const url = isFrameEdit ? `${API}/anime-frames/${product.id}` : `${API}/anime-frames`;
      const method = isFrameEdit ? "PUT" : "POST";
      const savePromise = fetch(url, { method, credentials: "include", body });
      const optimistic = buildOptimisticFrameProduct({
        formData,
        frameExistingImages,
        frameNewImageFiles,
        frameGalleryOrder,
        product,
        animeSeries,
        frameIsActive,
      });
      dispatchOptimisticSave(optimistic, Boolean(isFrameEdit), savePromise);
    } catch (error) {
      toast.error(error.message || "Failed to save frame");
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    if (selectedCategories.length === 0) {
      toast.error("Please select at least one category");
      return;
    }

    if (isFrameFlow) {
      await handleSubmitFrame();
      return;
    }

    const shopCategoryIds = resolveSubmitCategoryIds(selectedCategories, browsableCategories);
    if (shopCategoryIds.length === 0) {
      toast.error("Please select at least one category from the list above");
      return;
    }
    
    if (hasMagicJewelleryContext && !animeSeries.trim()) {
      toast.error("Please select a sub category for Magic Jewellery");
      return;
    }

    if (formData.price !== "" && !(parseFloat(formData.price) > 0)) {
      toast.error("Please enter a valid product price");
      return;
    }

    if (productVariants.length > 0 && !(parseFloat(formData.price) > 0)) {
      toast.error("Please enter a valid product price when using variants");
      return;
    }

    for (const block of productVariants) {
      if (!block.colorName?.trim()) {
        toast.error("Please enter color name for each variant block");
        return;
      }
      if ((block.images?.length || 0) === 0 && (block.existingImages?.length || 0) === 0) {
        toast.error(`Please upload images for color "${block.colorName}"`);
        return;
      }
      const selectedSizes = sizeLabelsForVariantBlock(block, {
        allowDefaultSize: hasMagicJewelleryContext,
      });
      if (!hasMagicJewelleryContext && selectedSizes.length === 0) {
        toast.error(`Please select at least one size for color "${block.colorName}"`);
        return;
      }
      for (const size of selectedSizes) {
        const stockValue = Math.max(0, parseInt(block.sizeStocks?.[size], 10) || 0);
        if (!Number.isFinite(stockValue) || stockValue < 0) {
          toast.error(`Invalid stock value for ${block.colorName} - ${size}`);
          return;
        }
      }
    }
    
    isSubmittingRef.current = true;

    try {
      const formDataToSend = new FormData();

      formDataToSend.append("name", formData.name);
      formDataToSend.append("description", formData.description);
      formDataToSend.append("badge", formData.badge);
      formDataToSend.append("isNew", formData.isNew);
      formDataToSend.append("isTrending", formData.isTrending);
      formDataToSend.append("showHardprintVideo", formData.showHardprintVideo);
      if (formData.showHardprintVideo) {
        formDataToSend.append("hardprintVideoUrl", formData.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL);
      }
      formDataToSend.append("isCustomizable", formData.isCustomizable);
      formDataToSend.append("customizationLabel", formData.customizationLabel || "");
      formDataToSend.append("originalPrice", formData.originalPrice || "");
      formDataToSend.append("materialComposition", formData.materialComposition || "");
      formDataToSend.append("pattern", formData.pattern || "");
      formDataToSend.append("fitType", formData.fitType || "");
      formDataToSend.append("sleeveType", formData.sleeveType || "");
      formDataToSend.append("collarStyle", formData.collarStyle || "");
      formDataToSend.append("lengthDetail", formData.lengthDetail || "");
      formDataToSend.append("countryOfOrigin", formData.countryOfOrigin || "");
      formDataToSend.append("customizationSettings", JSON.stringify(formData.customizationSettings || emptyCustomizationSettings()));

      // Auto-generate keywords from product name if not already set
      let keywordsArray = [];
      if (formData.keywords && formData.keywords.trim() !== "") {
        keywordsArray = formData.keywords.split(",").map((k) => k.trim()).filter(k => k);
      } else {
        keywordsArray = generateKeywords(formData.name);
      }
      formDataToSend.append("keywords", JSON.stringify(keywordsArray));
      
      // Categories - send as array
      formDataToSend.append(
        "categoryIds",
        JSON.stringify(shopCategoryIds)
      );
      
      formDataToSend.append(
        "colors",
        JSON.stringify(
          (() => {
            let uploadIndex = 0;
            return productVariants
              .filter((b) => b.colorName?.trim())
              .map((b, index) => {
                const existingPhotoUrls = Array.isArray(b.existingImages)
                  ? b.existingImages.filter(Boolean)
                  : [];
                const galleryOrder = resolveGalleryOrder(
                  b.galleryOrder,
                  existingPhotoUrls,
                  b.images || []
                );

                const photoUrls = [];
                for (const item of galleryOrder) {
                  if (item.kind === "existing") {
                    const url = existingPhotoUrls[item.index];
                    if (url) photoUrls.push(url);
                    continue;
                  }

                  const file = (b.images || [])[item.index];
                  if (file) {
                    const token = `__COLOR_UPLOAD_${uploadIndex}__`;
                    photoUrls.push(token);
                    formDataToSend.append("colorPhotos", file);
                    uploadIndex += 1;
                  }
                }

                return {
                  key: b.id,
                  name: b.colorName.trim(),
                  hexCode: b.colorHex || "#000000",
                  photoUrl: photoUrls[0] || "",
                  photoUrls,
                  order: index,
                };
              });
          })()
        )
      );

      const variantsPayload = [];
      for (const b of productVariants) {
        const selectedSizes = sizeLabelsForVariantBlock(b, {
          allowDefaultSize: hasMagicJewelleryContext,
        });
        for (const sizeLabel of selectedSizes) {
          variantsPayload.push({
            colorKey: b.id,
            colorName: b.colorName,
            sizeLabel,
            price: parseFloat(formData.price) || 0,
            originalPrice: formData.originalPrice != null && formData.originalPrice !== "" ? parseFloat(formData.originalPrice) : null,
            stock: Math.max(0, parseInt(b.sizeStocks?.[sizeLabel], 10) || 0),
            sku: null,
          });
        }
      }
      formDataToSend.append("variants", JSON.stringify(variantsPayload));

      // Keep DB clean from legacy fruit weight payloads.
      formDataToSend.append(
        "weightOptions",
        JSON.stringify([])
      );
      formDataToSend.append("hasSinglePrice", "false");
      formDataToSend.append("singlePrice", "");

      const primaryVariant = productVariants.find(
        (v) =>
          v.colorName?.trim() &&
          ((v.existingImages?.length || 0) > 0 || (v.images?.length || 0) > 0)
      );
      if (primaryVariant) {
        const existingPhotoUrls = (primaryVariant.existingImages || []).filter(Boolean);
        const galleryOrder = resolveGalleryOrder(
          primaryVariant.galleryOrder,
          existingPhotoUrls,
          primaryVariant.images || []
        );
        const orderedExisting = [];
        for (const item of galleryOrder) {
          if (item.kind === "existing") {
            const url = existingPhotoUrls[item.index];
            if (url) orderedExisting.push(url);
          }
        }
        if (orderedExisting.length > 0) {
          formDataToSend.append("existingImages", JSON.stringify(orderedExisting));
        }
        const { imageOrder } = buildImageOrderSubmitPayload(
          galleryOrder,
          existingPhotoUrls,
          primaryVariant.images || []
        );
        if (imageOrder.length) {
          formDataToSend.append("imageOrder", JSON.stringify(imageOrder));
        }
      } else if (productVariants.length === 0) {
        const resolvedSimpleOrder = resolveGalleryOrder(
          simpleGalleryOrder,
          existingImages,
          simpleNewImages
        );
        const { imageOrder, filesInOrder } = buildImageOrderSubmitPayload(
          resolvedSimpleOrder,
          existingImages,
          simpleNewImages
        );
        filesInOrder.forEach((file) => formDataToSend.append("images", file));
        const orderedExisting = [];
        for (const item of resolvedSimpleOrder) {
          if (item.kind === "existing") {
            const url = existingImages[item.index];
            if (url) orderedExisting.push(url);
          }
        }
        if (orderedExisting.length > 0) {
          formDataToSend.append("existingImages", JSON.stringify(orderedExisting));
        }
        if (imageOrder.length) {
          formDataToSend.append("imageOrder", JSON.stringify(imageOrder));
        }
      } else if (product && existingImages.length > 0) {
        formDataToSend.append("existingImages", JSON.stringify(existingImages));
      }

      if (!hasMagicJewelleryContext) {
        formDataToSend.append("price", formData.price || "");
      }
      if (product && existingVideos.length > 0) {
        formDataToSend.append("existingVideos", JSON.stringify(existingVideos));
      }

      videos.forEach((file) => {
        formDataToSend.append("videos", file);
      });
      formDataToSend.append("instagramEmbeds", JSON.stringify(instagramEmbeds));

      if (hasMagicJewelleryContext) {
        formDataToSend.append("isAnimeFrame", "true");
        formDataToSend.append("price", formData.price);
        formDataToSend.append(
          "showFrameSizeOptions",
          formData.showFrameSizeOptions !== false ? "true" : "false"
        );
        formDataToSend.append("animeSeries", animeSeries.trim());
        formDataToSend.append("isActive", frameIsActive ? "true" : "false");
      }

      if (beforeFile) {
        formDataToSend.append("beforeImage", beforeFile);
      } else if (removeBeforeImage) {
        formDataToSend.append("removeBeforeImage", "true");
      } else if (beforePreviewUrl && !beforePreviewUrl.startsWith("blob:")) {
        formDataToSend.append("beforeImageUrl", beforePreviewUrl);
      }

      if (afterFile) {
        formDataToSend.append("afterImage", afterFile);
      } else if (removeAfterImage) {
        formDataToSend.append("removeAfterImage", "true");
      } else if (afterPreviewUrl && !afterPreviewUrl.startsWith("blob:")) {
        formDataToSend.append("afterImageUrl", afterPreviewUrl);
      }

      const url = isEdit ? `${API}/products/${product.id}` : `${API}/products`;
      const method = isEdit ? "PUT" : "POST";

      const savePromise = fetch(url, {
        method,
        credentials: "include",
        body: formDataToSend,
      });
      const optimistic = buildOptimisticShopProduct({
        formData,
        productVariants,
        product,
        selectedCategories,
        categories,
        isAnimeFrame: Boolean(product?.isAnimeFrame) || hasMagicJewelleryContext,
      });
      dispatchOptimisticSave(optimistic, isEdit, savePromise);
    } catch (error) {
      toast.error(error.message || "Failed to save product");
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleCancel = () => {
    if (isSubmittingRef.current) return;
    if (isDirty) {
      const ok = window.confirm("You have unsaved changes. Are you sure you want to cancel?");
      if (!ok) return;
    }
    resetFormToCreateDefaults();
    onCancel?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      handleCancel();
      return;
    }
    if (e.key === "Enter") {
      const tag = e.target?.tagName;
      if (tag === "TEXTAREA") return;
      if (isSubmittingRef.current) return;
      // Let selects behave normally; still allow Enter to submit otherwise
      e.preventDefault();
      formRef.current?.requestSubmit?.();
    }
  };

  const handleSimpleImagesChange = (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    const previews = selected.map((f) => URL.createObjectURL(f));
    setSimpleNewImages((prev) => {
      const next = [...prev, ...selected];
      setSimpleGalleryOrder((order) =>
        appendFilesToGalleryOrder(order, existingImages, prev, selected)
      );
      return next;
    });
    setSimpleImagePreviews((prev) => [...prev, ...previews]);
  };

  const removeSimpleNewImage = (imageIndex) => {
    setSimpleNewImages((prev) => {
      const nextImages = [...prev];
      nextImages.splice(imageIndex, 1);
      setSimpleImagePreviews((prevPreviews) => {
        const nextPreviews = [...prevPreviews];
        const removed = nextPreviews.splice(imageIndex, 1)[0];
        if (removed?.startsWith?.("blob:")) URL.revokeObjectURL(removed);
        return nextPreviews;
      });
      setSimpleGalleryOrder((order) =>
        (order || [])
          .filter((item) => !(item.kind === "new" && item.index === imageIndex))
          .map((item) =>
            item.kind === "new" && item.index > imageIndex
              ? { ...item, index: item.index - 1 }
              : item
          )
      );
      return nextImages;
    });
  };

  const removeSimpleExistingImage = (imageIndex) => {
    setExistingImages((prev) => {
      const next = [...prev];
      next.splice(imageIndex, 1);
      return next;
    });
    setSimpleGalleryOrder((order) =>
      (order || [])
        .filter((item) => !(item.kind === "existing" && item.index === imageIndex))
        .map((item) =>
          item.kind === "existing" && item.index > imageIndex
            ? { ...item, index: item.index - 1 }
            : item
        )
    );
  };

  const addVariantBlock = () => {
    setProductVariants((prev) => [
      ...prev,
      {
        id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        colorName: "",
        colorHex: "#000000",
        images: [],
        imagePreviews: [],
        existingImages: [],
        galleryOrder: [],
        collapsed: false,
      },
    ]);
  };

  const updateVariantBlock = (id, patch) => {
    setProductVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const removeVariantBlock = (id) => {
    setProductVariants((prev) => prev.filter((v) => v.id !== id));
  };

  const toggleVariantCollapse = (id) => {
    setProductVariants((prev) => prev.map((v) => (v.id === id ? { ...v, collapsed: !v.collapsed } : v)));
  };

  const toggleVariantSize = (id, sizeLabel, checked) => {
    setProductVariants((prev) => prev.map((v) => {
      if (v.id !== id) return v;
      const nextSizeStocks = { ...(v.sizeStocks || {}) };
      if (checked) nextSizeStocks[sizeLabel] = nextSizeStocks[sizeLabel] ?? "9999";
      else delete nextSizeStocks[sizeLabel];
      return { ...v, sizeStocks: nextSizeStocks };
    }));
  };

  const updateVariantSizeStock = (id, sizeLabel, stockValue) => {
    setProductVariants((prev) => prev.map((v) => {
      if (v.id !== id) return v;
      return {
        ...v,
        sizeStocks: {
          ...(v.sizeStocks || {}),
          [sizeLabel]: stockValue,
        },
      };
    }));
  };

  const handleVariantImagesChange = (id, files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    const target = productVariants.find((v) => v.id === id);
    if (!target?.colorName?.trim()) {
      toast.error("Enter color name first, then upload images");
      return;
    }
    const previews = selected.map((f) => URL.createObjectURL(f));
    setProductVariants((prev) => prev.map((v) => (
      v.id === id
        ? (() => {
            const prevImages = v.images || [];
            const nextImages = [...prevImages, ...selected];
            const nextPreviews = [...(v.imagePreviews || []), ...previews];
            return {
              ...v,
              images: nextImages,
              imagePreviews: nextPreviews,
              galleryOrder: appendFilesToGalleryOrder(
                v.galleryOrder,
                v.existingImages || [],
                prevImages,
                selected
              ),
            };
          })()
        : v
    )));
  };

  const removeVariantNewImage = (id, imageIndex) => {
    setProductVariants((prev) => prev.map((v) => {
      if (v.id !== id) return v;
      const nextImages = [...(v.images || [])];
      const nextPreviews = [...(v.imagePreviews || [])];
      const nextOrder = (v.galleryOrder || []).filter((item) => !(item.kind === "new" && item.index === imageIndex));
      const removedPreview = nextPreviews[imageIndex];
      if (typeof removedPreview === "string" && removedPreview.startsWith("blob:")) {
        URL.revokeObjectURL(removedPreview);
      }
      nextImages.splice(imageIndex, 1);
      nextPreviews.splice(imageIndex, 1);
      const normalizedOrder = nextOrder.map((item) => {
        if (item.kind === "new" && item.index > imageIndex) {
          return { ...item, index: item.index - 1 };
        }
        return item;
      });
      return {
        ...v,
        images: nextImages,
        imagePreviews: nextPreviews,
        galleryOrder: normalizedOrder,
      };
    }));
  };

  const removeVariantExistingImage = (id, imageIndex) => {
    setProductVariants((prev) => prev.map((v) => {
      if (v.id !== id) return v;
      const nextExisting = [...(v.existingImages || [])];
      const nextOrder = (v.galleryOrder || []).filter((item) => !(item.kind === "existing" && item.index === imageIndex));
      nextExisting.splice(imageIndex, 1);
      const normalizedOrder = nextOrder.map((item) => {
        if (item.kind === "existing" && item.index > imageIndex) {
          return { ...item, index: item.index - 1 };
        }
        return item;
      });
      return {
        ...v,
        existingImages: nextExisting,
        galleryOrder: normalizedOrder,
      };
    }));
  };

  const pickColorFromImageClick = (id, e) => {
    const img = e.currentTarget;
    const rect = img.getBoundingClientRect();
    const scaleX = img.naturalWidth / rect.width;
    const scaleY = img.naturalHeight / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const toHex = (n) => n.toString(16).padStart(2, "0");
    const hex = `#${toHex(pixel[0])}${toHex(pixel[1])}${toHex(pixel[2])}`.toUpperCase();
    updateVariantBlock(id, { colorHex: hex });
  };

  // Generate product description via backend (one-time per product when cached; Regenerate forces new)
  const handleGenerateDescription = async (forceRegenerate = false) => {
    if (!formData.name?.trim()) {
      toast.error("Enter product name first");
      return;
    }
    setGeneratingDescription(true);
    try {
      const categoryNames = selectedCategories
        .map((id) => categories.find((c) => c.id === id)?.name)
        .filter(Boolean)
        .join(", ");
      const sizeVariant = [...new Set(productVariants.flatMap((v) => Object.keys(v.sizeStocks || {})))]
        .filter(Boolean)
        .join(", ");
      const allPrices = [parseFloat(formData.price)].filter((p) => Number.isFinite(p) && p > 0);
      let priceRange = "";
      if (allPrices.length > 0) {
        const minPrice = Math.min(...allPrices);
        priceRange = `₹${minPrice}`;
      }
      const payload = {
        product_name: formData.name.trim(),
        category: categoryNames || "General",
        size: sizeVariant || "One size",
        material: "",
        color: "",
        target_audience: "",
        price_range: priceRange || "",
        use_case: "",
        features: formData.keywords || formData.badge || "",
        language: descriptionLanguage,
      };
      if (isEdit && product?.id) {
        payload.productId = product.id;
        payload.forceRegenerate = forceRegenerate;
      }
      const firstVariantWithImage = productVariants.find(
        (v) => (v.existingImages?.length || 0) > 0 || (v.imagePreviews?.length || 0) > 0
      );
      const firstImageUrl = firstVariantWithImage?.existingImages?.[0] || null;
      if (firstImageUrl) {
        payload.imageUrl = firstImageUrl.startsWith("http") ? firstImageUrl : `${API}${firstImageUrl.startsWith("/") ? "" : "/"}${firstImageUrl}`;
      }
      const res = await fetch(`${API}/generate-description`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate");
      if (data.description) setFormData((prev) => ({ ...prev, description: data.description }));
      toast.success(data.fromCache ? "Description loaded from cache" : "Description generated");
    } catch (e) {
      toast.error(e.message || "Could not generate description");
    } finally {
      setGeneratingDescription(false);
    }
  };

  // Generate keywords from product name
  const generateKeywords = (productName) => {
    if (!productName || productName.trim() === "") {
      return [];
    }
    
    // Convert to lowercase and split by spaces, hyphens, and other separators
    const words = productName
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // Remove special characters except hyphens
      .split(/[\s-]+/) // Split by spaces and hyphens
      .filter(word => word.length > 2) // Filter out very short words
      .filter((word, index, self) => self.indexOf(word) === index); // Remove duplicates
    
    // Also add the full name as a keyword (if it's not too long)
    if (productName.length <= 50) {
      words.unshift(productName.toLowerCase().trim());
    }
    
    return words;
  };

  // Track previous product name to detect changes
  const prevProductNameRef = useRef("");
  const isInitialLoadRef = useRef(true);
  
  // Auto-generate keywords when product name changes
  useEffect(() => {
    // On initial load, set the ref and skip auto-generation
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
      prevProductNameRef.current = formData.name || "";
      return;
    }
    
    // Only auto-generate if name actually changed (not on initial load)
    if (formData.name && formData.name.trim() !== "" && formData.name !== prevProductNameRef.current) {
      const autoKeywords = generateKeywords(formData.name);
      const keywordsString = autoKeywords.join(", ");
      
      setFormData(prev => ({
        ...prev,
        keywords: keywordsString
      }));
      
      prevProductNameRef.current = formData.name;
    } else if (!formData.name || formData.name.trim() === "") {
      // Clear keywords if name is empty
      setFormData(prev => ({
        ...prev,
        keywords: ""
      }));
      prevProductNameRef.current = "";
    }
  }, [formData.name]);
  
  // Reset initial load flag when product changes
  useEffect(() => {
    isInitialLoadRef.current = true;
    prevProductNameRef.current = "";
  }, [product]);

  return (
    <div className="rounded-xl shadow-md p-6 mb-6 border" style={{ backgroundColor: "var(--background)", borderColor: "var(--border)" }}>
      <div className="flex items-start justify-between gap-4 mb-6">
        <h2 className="text-xl font-bold" style={{ color: "var(--foreground)" }}>
          {isEdit ? "Edit Product" : "Add New Product"}
        </h2>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2 rounded-lg font-semibold transition"
            style={{ backgroundColor: "var(--secondary)", color: "var(--foreground)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => formRef.current?.requestSubmit?.()}
            className="px-4 py-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-2"
            style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}
          >
            {isEdit ? "Update" : "Save"}
          </button>
        </div>
      </div>
      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-6">
        <div>
          <label className="block text-sm font-semibold mb-2" style={{ color: "var(--foreground)" }}>Product Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
            required
          />
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold mb-2" style={{ color: "var(--foreground)" }}>
              Categories *
            </label>
            <p className="text-xs mb-2" style={{ color: "var(--muted)" }}>
              All storefront categories in one place (e.g. Glow in Dark, Magic Jewellery, Unisex Tees). Pick frame
              categories for wall art; pick shop categories for apparel and other items.
            </p>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 p-3 rounded-xl border-2"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--muted)" }}
            >
              {browsableCategories.map((cat) => {
                const catId = Number(cat.id);
                const isSelected = selectedCategories.some((id) => Number(id) === catId);
                return (
                  <label
                    key={cat.id}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition ${
                      isSelected ? "border-pink-500 shadow-sm" : "border-gray-200 bg-white hover:border-pink-300"
                    }`}
                    style={isSelected ? { backgroundColor: "var(--primary)" } : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        if (isSelected) {
                          setSelectedCategories(
                            selectedCategories.filter((id) => Number(id) !== catId)
                          );
                        } else {
                          setSelectedCategories([...selectedCategories, catId]);
                        }
                      }}
                      className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500 shrink-0"
                    />
                    <span className={`text-sm font-medium leading-tight ${isSelected ? "text-white" : "text-gray-800"}`}>
                      {cat.name}
                    </span>
                  </label>
                );
              })}
            </div>
            {browsableCategories.length === 0 ? (
              <p className="text-xs mt-2" style={{ color: "var(--muted)" }}>
                No categories loaded. Check Categories in admin or refresh the page.
              </p>
            ) : null}
            {selectedCategories.length === 0 ? (
              <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>
                Select at least one category.
              </p>
            ) : null}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <label className="block text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                  Sub category {isFrameFlow || hasMagicJewelleryContext ? "*" : "(for frame products)"}
                </label>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Frame sub categories (Admin → Anime Categories). Required when you add a frame product.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddAnimeCatInput((v) => !v)}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  {showAddAnimeCatInput ? "Close" : "+ Quick add sub category"}
                </button>
                <a
                  href="/admin/anime-categories"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-gray-500 hover:underline"
                >
                  Manage ↗
                </a>
              </div>
            </div>
            {showAddAnimeCatInput ? (
              <div className="mb-2 flex gap-2">
                <input
                  type="text"
                  value={newAnimeCatName}
                  onChange={(e) => setNewAnimeCatName(e.target.value)}
                  placeholder="New sub category name…"
                  className="flex-1 px-3 py-2 border rounded-lg text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreateAnimeCategory();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={creatingAnimeCat || !newAnimeCatName.trim()}
                  onClick={handleCreateAnimeCategory}
                  className="px-3 py-2 rounded-lg bg-black text-white text-xs font-bold disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            ) : null}
            <select
              value={animeSeries}
              onChange={(e) => setAnimeSeries(e.target.value)}
              className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
            >
              <option value="">— Select sub category —</option>
              {frameSubCategoryOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {(isFrameFlow || hasMagicJewelleryContext) && !animeSeries && (
              <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>
                Choose a sub category for this listing.
              </p>
            )}
          </div>
        </div>

        {!isFrameFlow ? (
        <div className="rounded-xl border-2 border-neutral-200 bg-neutral-100 p-4 md:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Top highlights (optional)</h3>
            <p className="text-xs mt-1 text-neutral-600">
              Shown on the product page above &quot;About this item&quot;. Leave blank to hide a row.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRODUCT_HIGHLIGHT_FIELDS.map(({ key, label }) => (
              <div key={key}>
                <label className="block text-xs font-semibold mb-1.5 text-neutral-600">{label}</label>
                <input
                  type="text"
                  value={formData[key]}
                  onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40 focus:border-neutral-300"
                  placeholder="Optional"
                  maxLength={500}
                  autoComplete="off"
                />
              </div>
            ))}
          </div>
        </div>
        ) : null}

        <div className="rounded-xl border-2 border-neutral-200 bg-neutral-100 p-4 md:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">
              About this item {!isFrameFlow ? "*" : "(optional)"}
            </h3>
            <p className="text-xs mt-1 text-neutral-600">
              Long-form copy for the product page. Use a blank line between paragraphs.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-600">AI assist</span>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={descriptionLanguage}
                onChange={(e) => setDescriptionLanguage(e.target.value)}
                className="text-sm border border-neutral-200 rounded-md px-2 py-1.5 bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
                disabled={generatingDescription}
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
              </select>
              <button
                type="button"
                onClick={() => handleGenerateDescription(false)}
                disabled={generatingDescription}
                className="text-sm px-3 py-1.5 bg-white border border-neutral-200 text-neutral-800 rounded-lg font-medium hover:bg-neutral-50 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {generatingDescription ? (
                  <>
                    <span className="inline-block w-3.5 h-3.5 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
                    Generating…
                  </>
                ) : (
                  "Generate description"
                )}
              </button>
              {isEdit && product?.id && (
                <button
                  type="button"
                  onClick={() => handleGenerateDescription(true)}
                  disabled={generatingDescription}
                  className="text-sm px-3 py-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg font-medium hover:bg-amber-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Regenerate
                </button>
              )}
            </div>
          </div>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-4 py-2.5 border border-neutral-200 rounded-lg text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40 focus:border-neutral-300 transition min-h-28"
            rows="5"
            required={!isFrameFlow}
            placeholder="Describe the product for shoppers…"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Product Price {productVariants.length > 0 ? "*" : "(optional)"}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
              placeholder="Enter selling price"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">MRP (optional)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={formData.originalPrice}
              onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
              className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Badge (e.g., 60 Min Delivery)</label>
            <input
              type="text"
              value={formData.badge}
              onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
              className="w-full px-4 py-2.5 border-2 rounded-lg focus:outline-none transition"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
              placeholder="Optional"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Options</label>
            <div className="space-y-2">
              {!isFrameFlow ? (
                <>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.isNew}
                      onChange={(e) => setFormData({ ...formData, isNew: e.target.checked })}
                      className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500"
                    />
                    <span className="text-sm text-gray-700">New Arrival</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.isTrending}
                      onChange={(e) => setFormData({ ...formData, isTrending: e.target.checked })}
                      className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500"
                    />
                    <span className="text-sm text-gray-700">Trending</span>
                  </label>
                </>
              ) : null}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.showHardprintVideo}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      showHardprintVideo: e.target.checked,
                      hardprintVideoUrl: formData.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL,
                    })
                  }
                  className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500"
                />
                <span className="text-sm text-gray-700">Show &quot;How to hang the frame&quot; video</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.showFrameSizeOptions !== false}
                  onChange={(e) =>
                    setFormData({ ...formData, showFrameSizeOptions: e.target.checked })
                  }
                  className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500"
                />
                <span className="text-sm text-gray-700">
                  Show frame size options on product page
                </span>
              </label>
              {formData.showHardprintVideo ? (
                <label className="flex flex-col sm:flex-row sm:items-center gap-2 mt-2">
                  <span className="text-sm text-gray-700 shrink-0">Hang video clip</span>
                  <select
                    value={formData.hardprintVideoUrl || DEFAULT_HARDPRINT_VIDEO_URL}
                    onChange={(e) => setFormData({ ...formData, hardprintVideoUrl: e.target.value })}
                    className="px-3 py-2 border rounded-lg text-sm max-w-xs"
                  >
                    {HARDPRINT_VIDEO_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </div>
        </div>

        <BeforeAfterImageFields
          beforePreviewUrl={removeBeforeImage ? "" : beforePreviewUrl}
          afterPreviewUrl={removeAfterImage ? "" : afterPreviewUrl}
          onBeforeChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBeforeFile(file);
            setBeforePreviewUrl(URL.createObjectURL(file));
            setRemoveBeforeImage(false);
          }}
          onAfterChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setAfterFile(file);
            setAfterPreviewUrl(URL.createObjectURL(file));
            setRemoveAfterImage(false);
          }}
          onClearBefore={() => {
            setBeforeFile(null);
            setBeforePreviewUrl("");
            setRemoveBeforeImage(true);
          }}
          onClearAfter={() => {
            setAfterFile(null);
            setAfterPreviewUrl("");
            setRemoveAfterImage(true);
          }}
        />

        {isFrameFlow ? (
          <AdminFrameProductFields
            frameSizes={frameSizes}
            setFrameSizes={setFrameSizes}
            frameExistingImages={frameExistingImages}
            setFrameExistingImages={setFrameExistingImages}
            frameNewImageFiles={frameNewImageFiles}
            setFrameNewImageFiles={setFrameNewImageFiles}
            frameGalleryOrder={frameGalleryOrder}
            setFrameGalleryOrder={setFrameGalleryOrder}
            frameIsActive={frameIsActive}
            setFrameIsActive={setFrameIsActive}
            returnExchangeInfo={frameReturnExchangeInfo}
            onReturnExchangeChange={setFrameReturnExchangeInfo}
            beforePreviewUrl={beforePreviewUrl}
            afterPreviewUrl={afterPreviewUrl}
            productName={formData.name}
            imageError={frameImageError}
          />
        ) : null}

        <div className="rounded-xl border-2 border-neutral-200 bg-neutral-100 p-4 md:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Customization Settings</h3>
              <p className="text-xs mt-1 text-neutral-600">
                {isFrameFlow
                  ? "When enabled, shoppers see Customize now (photo, size, WhatsApp). Tick Frame design options to show Neon / 3D picks."
                  : "Control the customization inputs shown to shoppers on the product page."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-800">
                <input
                  type="checkbox"
                  checked={Boolean(formData.customizationSettings?.enabled)}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    setFormData((prev) => ({
                      ...prev,
                      isCustomizable: enabled,
                      customizationSettings: {
                        ...(prev.customizationSettings || emptyCustomizationSettings()),
                        enabled,
                        ...(enabled
                          ? {}
                          : { showFrameDesign: false }),
                      },
                    }));
                  }}
                  className="h-4 w-4 rounded border-neutral-300 text-black focus:ring-black/20"
                />
                Enable customization
              </label>
              {isFrameFlow ? (
                <label
                  className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold ${
                    formData.customizationSettings?.enabled
                      ? "border-neutral-200 bg-white text-neutral-800"
                      : "border-neutral-100 bg-neutral-50 text-neutral-400"
                  }`}
                  title={
                    formData.customizationSettings?.enabled
                      ? "Shoppers can pick Neon Glow, 3D, etc."
                      : "Turn on customization first"
                  }
                >
                  <input
                    type="checkbox"
                    disabled={!formData.customizationSettings?.enabled}
                    checked={Boolean(formData.customizationSettings?.showFrameDesign)}
                    onChange={(e) =>
                      updateCustomizationSettings(setFormData, { showFrameDesign: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-neutral-300 text-black focus:ring-black/20 disabled:opacity-40"
                  />
                  Frame design options
                </label>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Max Name Characters</label>
              <input
                type="number"
                min="0"
                max="5000"
                value={formData.customizationSettings?.maxNameChars ?? 0}
                onChange={(e) => updateCustomizationSettings(setFormData, { maxNameChars: e.target.value === "0" ? null : e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
                placeholder="0 = unlimited"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Max Message Characters</label>
              <input
                type="number"
                min="0"
                max="5000"
                value={formData.customizationSettings?.maxMessageChars ?? 0}
                onChange={(e) => updateCustomizationSettings(setFormData, { maxMessageChars: e.target.value === "0" ? null : e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
                placeholder="0 = unlimited"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Max Upload Images</label>
              <input
                type="number"
                min="1"
                max="10"
                value={formData.customizationSettings?.maxUploadImages ?? 3}
                onChange={(e) => updateCustomizationSettings(setFormData, { maxUploadImages: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Max Image Size (MB)</label>
              <input
                type="number"
                min="1"
                max="50"
                value={formData.customizationSettings?.maxImageSizeMb ?? 5}
                onChange={(e) => updateCustomizationSettings(setFormData, { maxImageSizeMb: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Allowed Image Types</label>
            <div className="flex flex-wrap gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-3">
              {["jpg", "png", "webp"].map((type) => (
                <label key={type} className="flex items-center gap-2 text-sm font-medium text-neutral-800">
                  <input
                    type="checkbox"
                    checked={(formData.customizationSettings?.allowedImageTypes || []).includes(type)}
                    onChange={(e) => toggleAllowedImageType(setFormData, type, e.target.checked)}
                    className="h-4 w-4 rounded border-neutral-300 text-black focus:ring-black/20"
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Name Placeholder</label>
              <input
                type="text"
                value={formData.customizationSettings?.namePlaceholder || ""}
                onChange={(e) => updateCustomizationSettings(setFormData, { namePlaceholder: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
                placeholder="Enter name"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-neutral-600">Message Placeholder</label>
              <input
                type="text"
                value={formData.customizationSettings?.messagePlaceholder || ""}
                onChange={(e) => updateCustomizationSettings(setFormData, { messagePlaceholder: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/40"
                placeholder="Enter message"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-800">
              <input
                type="checkbox"
                checked={Boolean(formData.customizationSettings?.messageRequired)}
                onChange={(e) => updateCustomizationSettings(setFormData, { messageRequired: e.target.checked })}
                className="h-4 w-4 rounded border-neutral-300 text-black focus:ring-black/20"
              />
              Message Required
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-800">
              <input
                type="checkbox"
                checked={Boolean(formData.customizationSettings?.imageRequired)}
                onChange={(e) => updateCustomizationSettings(setFormData, { imageRequired: e.target.checked })}
                className="h-4 w-4 rounded border-neutral-300 text-black focus:ring-black/20"
              />
              Image Upload Required
            </label>
          </div>
        </div>

        {!isFrameFlow ? (
        <>
        <div className="border rounded-xl p-4 space-y-4" style={{ borderColor: "var(--border)", backgroundColor: "var(--muted)" }}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "var(--foreground)" }}>
                Variant Type <span className="font-normal text-gray-500">(optional)</span>
              </label>
              <select
                value={variantMode}
                onChange={(e) => setVariantMode(e.target.value)}
                className="w-full px-3 py-2.5 border-2 rounded-lg focus:outline-none"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
              >
                <option value="color">Color</option>
              </select>
            </div>
            <div className="flex justify-start md:justify-end">
              <button
                type="button"
                onClick={addVariantBlock}
                className="px-4 py-2.5 text-white rounded-lg text-sm font-semibold transition"
                style={{ backgroundColor: "var(--primary)" }}
              >
                + Add New Product Variant
              </button>
            </div>
          </div>

          {productVariants.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">
                No variants yet. Save with name, category, and price, or upload product images below. Use{" "}
                <span className="font-medium">Add New Product Variant</span> when you need colours and sizes.
              </p>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "var(--foreground)" }}>
                  Product images
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    handleSimpleImagesChange(e.target.files);
                    e.target.value = "";
                  }}
                  className="block w-full text-sm text-gray-600"
                />
              </div>
              {(simpleImagePreviews.length > 0 || existingImages.length > 0) && (
                <AdminSortableImageGallery
                  galleryOrder={resolveGalleryOrder(simpleGalleryOrder, existingImages, simpleNewImages)}
                  onGalleryOrderChange={(order) => {
                    const {
                      existingUrls,
                      newFiles,
                      galleryOrder: nextOrder,
                    } = materializeGalleryOrder(order, existingImages, simpleNewImages);
                    setExistingImages(existingUrls);
                    setSimpleNewImages(newFiles);
                    setSimpleImagePreviews(reorderImagePreviews(newFiles, simpleNewImages, simpleImagePreviews));
                    setSimpleGalleryOrder(nextOrder);
                  }}
                  resolveSrc={(entry) =>
                    entry.kind === "existing"
                      ? existingImages[entry.index]
                      : simpleImagePreviews[entry.index]
                  }
                  onRemoveEntry={(entry) => {
                    if (entry.kind === "existing") removeSimpleExistingImage(entry.index);
                    else removeSimpleNewImage(entry.index);
                  }}
                />
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {productVariants.map((variant, vIndex) => (
                <div key={variant.id} className="rounded-lg border bg-white" style={{ borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 border-b" style={{ borderColor: "var(--border)" }}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-700">Variant {vIndex + 1}</span>
                      <span className="text-xs text-gray-500">{variant.colorName || "Color name pending"}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => toggleVariantCollapse(variant.id)}
                        className="px-2 py-1 rounded border text-xs"
                        style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
                      >
                        {variant.collapsed ? "Expand" : "Collapse"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVariantBlock(variant.id)}
                        className="px-2 py-1 bg-red-500 text-white rounded text-xs font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  {!variant.collapsed && (
                    <div className="p-3 space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Colour Name *</label>
                        <input
                          type="text"
                          value={variant.colorName}
                          onChange={(e) => updateVariantBlock(variant.id, { colorName: e.target.value })}
                          placeholder="e.g., Red"
                          className="w-full px-3 py-2 border-2 rounded-lg focus:outline-none"
                          style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Upload Product Images For This Variant *</label>
                        <input
                          ref={(el) => { variantImageInputRefs.current[variant.id] = el; }}
                          type="file"
                          multiple
                          accept="image/*"
                          disabled={!variant.colorName?.trim()}
                          onChange={(e) => {
                            handleVariantImagesChange(variant.id, e.target.files);
                            e.target.value = "";
                          }}
                          className="hidden"
                        />
                        <div
                          onDragEnter={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!variant.colorName?.trim()) return;
                            setVariantImageDropActiveId(variant.id);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!variant.colorName?.trim()) return;
                            setVariantImageDropActiveId(variant.id);
                          }}
                          onDragLeave={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (variantImageDropActiveId === variant.id) {
                              setVariantImageDropActiveId(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setVariantImageDropActiveId(null);
                            if (!variant.colorName?.trim()) return;
                            handleVariantImagesChange(variant.id, e.dataTransfer.files);
                          }}
                          className={`border-2 border-dashed rounded-xl p-4 text-center transition ${
                            variantImageDropActiveId === variant.id
                              ? "border-pink-500 bg-pink-50"
                              : "border-gray-200 bg-white hover:border-pink-300"
                          }`}
                        >
                          <p className="text-xs text-gray-700">
                            Drag and drop images here, or{" "}
                            <button
                              type="button"
                              disabled={!variant.colorName?.trim()}
                              onClick={() => variantImageInputRefs.current[variant.id]?.click()}
                              className="font-semibold underline disabled:opacity-50"
                            >
                              browse
                            </button>
                          </p>
                          <p className="text-[11px] text-gray-500 mt-1">Drag thumbnails below to set gallery order.</p>
                        </div>
                        {!variant.colorName?.trim() && (
                          <p className="text-xs text-amber-700 mt-1">Enter colour name first, then upload variant images.</p>
                        )}
                      </div>

                      {(variant.imagePreviews?.length > 0 || variant.existingImages?.length > 0) && (
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <label className="block text-xs font-semibold text-gray-600">Pick Color From Uploaded Image</label>
                            <input
                              type="color"
                              value={variant.colorHex || "#000000"}
                              onChange={(e) => updateVariantBlock(variant.id, { colorHex: e.target.value.toUpperCase() })}
                              className="w-10 h-8 p-0 border rounded"
                            />
                            <span className="text-xs text-gray-600">{(variant.colorHex || "#000000").toUpperCase()}</span>
                          </div>
                          <AdminSortableImageGallery
                            galleryOrder={resolveGalleryOrder(
                              variant.galleryOrder,
                              variant.existingImages || [],
                              variant.images || []
                            )}
                            onGalleryOrderChange={(order) => {
                              setProductVariants((prev) =>
                                prev.map((v) => {
                                  if (v.id !== variant.id) return v;
                                  const existing = v.existingImages || [];
                                  const files = v.images || [];
                                  const previews = v.imagePreviews || [];
                                  const {
                                    existingUrls,
                                    newFiles,
                                    galleryOrder: nextOrder,
                                  } = materializeGalleryOrder(order, existing, files);
                                  return {
                                    ...v,
                                    existingImages: existingUrls,
                                    images: newFiles,
                                    imagePreviews: reorderImagePreviews(newFiles, files, previews),
                                    galleryOrder: nextOrder,
                                  };
                                })
                              );
                            }}
                            resolveSrc={(entry) =>
                              entry.kind === "existing"
                                ? (variant.existingImages || [])[entry.index]
                                : (variant.imagePreviews || [])[entry.index]
                            }
                            onRemoveEntry={(entry) => {
                              if (entry.kind === "existing") {
                                removeVariantExistingImage(variant.id, entry.index);
                              } else {
                                removeVariantNewImage(variant.id, entry.index);
                              }
                            }}
                            onThumbClick={(_, e) => pickColorFromImageClick(variant.id, e)}
                          />
                        </div>
                      )}

                      <div className="border rounded-lg p-3" style={{ borderColor: "var(--border)", backgroundColor: "var(--muted)" }}>
                        <label className="text-xs font-semibold text-gray-700 block mb-2">
                          Available Sizes{hasMagicJewelleryContext ? " (optional)" : ""}
                        </label>
                        {hasMagicJewelleryContext ? (
                          <p className="text-[11px] mb-2" style={{ color: "var(--muted)" }}>
                            Leave unchecked for a single SKU per colour ({DEFAULT_COLOR_ONLY_SIZE}).
                          </p>
                        ) : null}
                        <div className="grid grid-cols-6 sm:grid-cols- md:grid-cols-12 gap-2">
                          {SIZE_OPTIONS.map((size) => {
                            const checked = Object.prototype.hasOwnProperty.call(variant.sizeStocks || {}, size);
                            return (
                              <label key={`${variant.id}-${size}`} className="inline-flex items-center gap-2 px-2 py-2 rounded-xs bg-teal-50" style={{ borderColor: "var(--border)" }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => toggleVariantSize(variant.id, size, e.target.checked)}
                                  className="w-4 h-4"
                                />
                                <span className="text-xs font-medium" style={{ color: "var(--foreground)" }}>{size}</span>
                              </label>
                            );
                          })}
                        </div>

                        {Object.keys(variant.sizeStocks || {}).length > 0 && (
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {SIZE_OPTIONS.filter((size) => Object.prototype.hasOwnProperty.call(variant.sizeStocks || {}, size)).map((size) => (
                              <div key={`${variant.id}-${size}-stock`} className="flex items-center gap-2">
                                <span className="text-xs font-semibold w-10" style={{ color: "var(--foreground)" }}>{size}</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={variant.sizeStocks?.[size] ?? "0"}
                                  onChange={(e) => updateVariantSizeStock(variant.id, size, e.target.value)}
                                  className="w-full px-2 py-1.5 border rounded-lg text-sm"
                                  style={{ borderColor: "var(--border)", backgroundColor: "var(--input)", color: "var(--foreground)" }}
                                  placeholder="Stock"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <VideoUpload
          videos={videos}
          existingVideos={existingVideos}
          onVideosChange={setVideos}
          onExistingVideosChange={setExistingVideos}
        />

        <InstagramEmbedInput
          instagramEmbeds={instagramEmbeds}
          onChange={setInstagramEmbeds}
        />
        </>
        ) : null}

        <div className="sticky bottom-0 pt-4 pb-2 border-t" style={{ backgroundColor: "var(--background)", borderColor: "var(--border)" }}>
          <div className="flex gap-4">
            <button
              type="submit"
              className="flex-1 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2"
              style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}
            >
              {isEdit ? "Update" : "Save"}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="px-6 py-3 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: "var(--secondary)", color: "var(--foreground)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
