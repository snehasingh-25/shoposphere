import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import fs from "fs";
import dotenv from "dotenv";
import { optimizeToWebpBuffer } from "./imageOptimizer.js";
import {
  uploadWebpBuffer,
  buildVariantUrls,
  buildTransformString,
  withCloudinaryTransforms,
} from "./cloudinaryStorage.js";
import { IMAGE_CONFIG } from "../config/images.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Parse Cloudinary URL if provided
let cloudinaryConfig = null;

if (process.env.CLOUDINARY_URL) {
  const url = process.env.CLOUDINARY_URL;
  const match = url.match(/cloudinary:\/\/([^:]+):([^@]+)@(.+)/);
  if (match) {
    cloudinaryConfig = {
      api_key: match[1],
      api_secret: match[2],
      cloud_name: match[3],
    };
  }
} else if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinaryConfig = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  };
}

if (cloudinaryConfig) {
  cloudinary.config(cloudinaryConfig);
  console.log("Cloudinary configured successfully");
}

// Local storage configuration
const uploadsDir = join(__dirname, "../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = file.originalname.split(".").pop();
    const prefix = file.mimetype.startsWith("video/") ? "video" : "image";
    cb(null, `${prefix}-${uniqueSuffix}.${ext}`);
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

export default upload;

// Video upload (larger size)
export const uploadVideo = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"), false);
    }
  },
});

// Combined upload for video and image (for reels: video + thumbnail)
export const uploadReelFiles = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max (for videos)
  },
  fileFilter: (req, file, cb) => {
    // Accept both video and image files
    if (file.mimetype.startsWith("video/") || file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video and image files are allowed"), false);
    }
  },
});

// Product media: images + videos + color-specific photos
export const uploadProductMedia = multer({
  storage: storage,
  limits: {
    fileSize: IMAGE_CONFIG.maxUploadBytes, // 10 MB (room for large phone photos pre-optimization)
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/") || file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video and image files are allowed"), false);
    }
  },
}).fields([
  { name: "images", maxCount: 10 },
  { name: "colorPhotos", maxCount: 30 },
  { name: "videos", maxCount: 5 },
  { name: "beforeImage", maxCount: 1 },
  { name: "afterImage", maxCount: 1 },
]);

// Customer customization image upload
export const uploadCustomizationImage = multer({
  storage: storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
}).single("customImage");

export const uploadCustomizationImages = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
}).fields([
  { name: "customizationImages", maxCount: 10 },
]);

// Helper function to upload to Cloudinary
export const uploadToCloudinary = async (filePath) => {
  if (!cloudinaryConfig) {
    return null;
  }

  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: "ecommerce",
    });
    // Delete local file after upload
    fs.unlinkSync(filePath);
    return withCloudinaryTransforms(result.secure_url, buildTransformString({ width: 600 }));
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return null;
  }
};

// Helper function to get image URL
export const getImageUrl = async (file) => {
  if (cloudinaryConfig) {
    const cloudinaryUrl = await uploadToCloudinary(file.path);
    if (cloudinaryUrl) {
      return cloudinaryUrl;
    }
  }
  // Return local file path
  return `/uploads/${file.filename}`;
};

export const getVideoUrl = async (file) => {
  if (cloudinaryConfig) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: "ecommerce",
        resource_type: "video",
      });
      fs.unlinkSync(file.path);
      return result.secure_url;
    } catch (error) {
      console.error("Cloudinary video upload error:", error);
      // fall through to local
    }
  }
  return `/uploads/${file.filename}`;
};

/**
 * Optimizes a product image file to WebP via Sharp, uploads to Cloudinary
 * under `ecommerce/products/`, and returns a structured ImageMeta object.
 *
 * Unlike `getImageUrl()` (used for banners/categories), this always requires
 * Cloudinary. The caller (products.js) should store the returned ImageMeta in
 * `imagesMeta` and put `meta.variants.large` in the compat `images` array.
 *
 * @param {import('multer').File} file - Multer file object
 * @param {number|string} productId - Used to name the Cloudinary asset
 * @returns {Promise<import('../config/images.js').ImageMeta>}
 */
export const getProductImageMeta = async (file, productId) => {
  if (!cloudinaryConfig) {
    throw new Error(
      "CLOUDINARY_URL is required for product image uploads. Please configure it in your environment."
    );
  }

  const { buffer, width, height, sizeBytes } = await optimizeToWebpBuffer(
    file.path,
    file.mimetype
  );

  const imageId = `${productId}-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const publicId = `${IMAGE_CONFIG.cloudinaryFolder}/${imageId}`;

  const uploadResult = await uploadWebpBuffer(buffer, publicId);

  const variants = buildVariantUrls(publicId, cloudinaryConfig.cloud_name);

  return {
    id: imageId,
    publicId,
    variants,
    width,
    height,
    sizeBytes,
    format: "webp",
    storage: "cloudinary",
  };
};

/** Upload multiple product images in parallel (Sharp + Cloudinary per file). */
export async function getProductImageMetasParallel(files, productId) {
  if (!files?.length) return [];
  const results = await Promise.all(
    files.map((file) =>
      getProductImageMeta(file, productId).catch((err) => {
        console.error("Product image upload failed:", err?.message || err);
        return null;
      })
    )
  );
  return results.filter(Boolean);
}
