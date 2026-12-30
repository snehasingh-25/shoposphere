import express from "express";
import prisma from "../prisma.js";
import { cacheMiddleware } from "../utils/cache.js";
import { publicBrowseRateLimiter } from "../utils/rateLimit.js";
import { getReviewStatsMap, withReviewStats } from "../utils/reviewStats.js";
import {
  filterBrowsableShopCategories,
  isHiddenFromShopBrowse,
  sortBrowsableCategories,
  dedupeCategoriesBySlug,
} from "../utils/categoryBrowse.js";

const router = express.Router();

const HOME_PRODUCT_LIMIT = 20;
const HOME_REEL_LIMIT = 16;

function parseJsonArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function deriveSizesFromVariants(variants = []) {
  const byLabel = new Map();
  for (const v of variants) {
    if (!v?.sizeLabel) continue;
    const label = String(v.sizeLabel).trim() || "Standard";
    const price = Number(v.price || 0);
    const stock = Math.max(0, Number(v.stock || 0));
    const originalPrice = v.originalPrice != null && v.originalPrice !== "" ? Number(v.originalPrice) : null;

    if (!byLabel.has(label)) {
      byLabel.set(label, {
        id: v.id,
        label,
        price,
        originalPrice,
        stock,
      });
      continue;
    }

    const current = byLabel.get(label);
    current.stock += stock;
    if (price < current.price) {
      current.id = v.id;
      current.price = price;
      current.originalPrice = originalPrice != null ? originalPrice : current.originalPrice;
    }
  }
  return [...byLabel.values()];
}

function compactHomeProduct(p, statsMap, activeAnimeCategories = []) {
  const baseCategories = (p.categories || []).map((pc) => ({
    id: pc.category.id,
    name: pc.category.name,
    slug: pc.category.slug,
  }));

  // Check if product matches any active anime category and tag it
  if (Array.isArray(activeAnimeCategories) && activeAnimeCategories.length > 0) {
    const pName = (p.name || "").toLowerCase();
    const pDesc = (p.description || "").toLowerCase();
    const pKeywords = (Array.isArray(p.keywords) ? p.keywords.join(" ") : String(p.keywords || "")).toLowerCase();

    for (const ac of activeAnimeCategories) {
      const term = (ac.name || "").toLowerCase().trim();
      const slugTerm = (ac.slug || "").toLowerCase().trim();
      if (
        (term && (pName.includes(term) || pDesc.includes(term) || pKeywords.includes(term))) ||
        (slugTerm && (pName.includes(slugTerm) || pDesc.includes(slugTerm) || pKeywords.includes(slugTerm)))
      ) {
        baseCategories.push({
          id: 100000 + ac.id,
          animeCategoryId: ac.id,
          isAnimeCategory: true,
          name: ac.name,
          slug: ac.slug,
        });
      }
    }
  }

  const base = {
    id: p.id,
    name: p.name,
    images: parseJsonArray(p.images),
    isAnimeFrame: Boolean(p.isAnimeFrame),
    showFrameSizeOptions: p.showFrameSizeOptions !== false,
    frameBasePrice: p.frameBasePrice != null ? Number(p.frameBasePrice) : null,
    originalPrice: p.originalPrice != null ? Number(p.originalPrice) : null,
    categories: baseCategories,
    colors: (p.colors || []).map((c) => ({
      id: c.id,
      name: c.name,
      hexCode: c.hexCode,
    })),
    sizes: deriveSizesFromVariants(p.variants || []),
  };
  return statsMap ? withReviewStats(base, statsMap) : base;
}

function compactHomeReel(reel, statsMap) {
  return {
    id: reel.id,
    title: reel.title,
    url: reel.url,
    thumbnail: reel.thumbnail,
    platform: reel.platform,
    videoUrl: reel.videoUrl,
    isTrending: reel.isTrending,
    isFeatured: reel.isFeatured,
    discountPct: reel.discountPct,
    placement: reel.placement,
    product: reel.product ? compactHomeProduct(reel.product, statsMap) : null,
  };
}

/**
 * GET /home — Single request for homepage: categories, products, reels.
 * Keeps payload compact and avoids duplicate banner fetches handled by BannerSlider.
 * Cached 5 minutes.
 */
router.get("/", publicBrowseRateLimiter, cacheMiddleware(5 * 60 * 1000), async (req, res) => {
  try {
    const [categories, animeCategories, products, reels] = await Promise.all([
      prisma.category.findMany({
        where: { parentId: null, isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          imageUrl: true,
          _count: { select: { products: true } },
        },
        orderBy: [{ order: "asc" }, { name: "asc" }],
      }),
      prisma.animeCategory.findMany({
        where: { isActive: true, parentId: null },
        select: {
          id: true,
          name: true,
          slug: true,
          imageUrl: true,
          order: true,
        },
        orderBy: [{ order: "asc" }, { name: "asc" }],
      }),
      prisma.product.findMany({
        select: {
          id: true,
          name: true,
          description: true,
          keywords: true,
          images: true,
          isAnimeFrame: true,
          showFrameSizeOptions: true,
          frameBasePrice: true,
          originalPrice: true,
          variants: {
            select: {
              id: true,
              sizeLabel: true,
              price: true,
              originalPrice: true,
              stock: true,
            },
          },
          colors: {
            select: {
              id: true,
              name: true,
              hexCode: true,
            },
          },
          categories: {
            select: {
              category: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
        },
        orderBy: [{ order: "asc" }, { createdAt: "desc" }],
        take: HOME_PRODUCT_LIMIT,
      }),
      prisma.reel.findMany({
        where: { isActive: true, placement: "home" },
        orderBy: { order: "asc" },
        take: HOME_REEL_LIMIT,
        select: {
          id: true,
          title: true,
          url: true,
          thumbnail: true,
          platform: true,
          videoUrl: true,
          isTrending: true,
          isFeatured: true,
          discountPct: true,
          placement: true,
          product: {
            select: {
              id: true,
              name: true,
              description: true,
              keywords: true,
              images: true,
              variants: {
                select: {
                  id: true,
                  sizeLabel: true,
                  price: true,
                  originalPrice: true,
                  stock: true,
                },
              },
              colors: {
                select: {
                  id: true,
                  name: true,
                  hexCode: true,
                },
              },
              categories: {
                select: {
                  category: {
                    select: {
                      id: true,
                      name: true,
                      slug: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    const formattedAnimeCategories = (animeCategories || []).map((ac) => ({
      id: 100000 + ac.id,
      animeCategoryId: ac.id,
      isAnimeCategory: true,
      name: ac.name,
      slug: ac.slug,
      imageUrl: ac.imageUrl,
      order: 100 + (ac.order || 0),
      _count: { products: 0 },
    }));

    const browsableShop = filterBrowsableShopCategories(categories);
    const frameSeriesOnHome = formattedAnimeCategories.filter((c) => !isHiddenFromShopBrowse(c));
    const mergedBrowse = dedupeCategoriesBySlug([...browsableShop, ...frameSeriesOnHome]);
    const allCategories = sortBrowsableCategories(mergedBrowse);

    const productIds = [
      ...products.map((p) => p.id),
      ...reels.map((r) => r.product?.id).filter(Boolean),
    ];
    const statsMap = await getReviewStatsMap(productIds);

    res.json({
      categories: allCategories,
      products: products.map((p) => compactHomeProduct(p, statsMap, animeCategories)),
      reels: reels.map((r) => compactHomeReel(r, statsMap)),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
