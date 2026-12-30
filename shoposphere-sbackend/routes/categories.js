import express from "express";
import { requireRole } from "../utils/auth.js";
import upload, { getImageUrl } from "../utils/upload.js";
import prisma from "../prisma.js";
import { cacheMiddleware, invalidateCache } from "../utils/cache.js";
import { validateCategoryParent, assertSlugUniqueForCategory } from "../utils/categoryHierarchy.js";
import {
  filterBrowsableShopCategories,
  isHiddenFromShopBrowse,
  sortBrowsableCategories,
  dedupeCategoriesBySlug,
} from "../utils/categoryBrowse.js";

const router = express.Router();

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

function parseBoolean(value, defaultValue = true) {
  if (value === undefined || value === null || value === "") return defaultValue;
  return value === "true" || value === true;
}

const categoryListInclude = {
  _count: {
    select: { products: true, children: true },
  },
  parent: {
    select: { id: true, name: true, slug: true },
  },
};

const activeChildrenInclude = {
  children: {
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      order: true,
      isActive: true,
      parentId: true,
    },
  },
};

const activeAnimeChildrenInclude = {
  children: {
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  },
};

async function loadAnimeSubcategoriesByParentSlug(slug) {
  const parent = await prisma.animeCategory.findFirst({
    where: { slug, parentId: null, isActive: true },
  });
  if (!parent) return { parent: null, subCategories: [] };
  const subCategories = await prisma.animeCategory.findMany({
    where: { parentId: parent.id, isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  });
  return { parent, subCategories };
}

function mapAnimeChildToBrowseChild(child) {
  return {
    id: 100000 + child.id,
    animeCategoryId: child.id,
    isAnimeCategory: true,
    name: child.name,
    slug: child.slug,
    imageUrl: child.imageUrl,
    order: child.order,
    isActive: child.isActive,
    parentId: child.parentId,
  };
}

// Get all categories (public) - Cached for 5 minutes
router.get("/", cacheMiddleware(5 * 60 * 1000), async (req, res) => {
  try {
    const includeAnime = req.query.includeAnime !== "false";
    const forAdmin = !includeAnime;

    const categoryWhere = forAdmin ? {} : { parentId: null, isActive: true };

    const categoryQuery = {
      where: categoryWhere,
      include: {
        ...categoryListInclude,
        ...(forAdmin ? {} : activeChildrenInclude),
      },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    };

    const [categories, animeCategories] = await Promise.all([
      prisma.category.findMany(categoryQuery),
      includeAnime
        ? prisma.animeCategory.findMany({
            where: { isActive: true, parentId: null },
            include: activeAnimeChildrenInclude,
            orderBy: [{ order: "asc" }, { name: "asc" }],
          })
        : Promise.resolve([]),
    ]);

    const browsableShop = forAdmin ? categories : filterBrowsableShopCategories(categories);

    if (!includeAnime || !animeCategories || animeCategories.length === 0) {
      return res.json(forAdmin ? categories : sortBrowsableCategories(browsableShop));
    }

    const animeProducts = await prisma.product.findMany({
      where: {
        OR: [
          { categories: { some: { category: { slug: "anime-frames" } } } },
          { name: { contains: "anime" } },
        ],
      },
      select: {
        id: true,
        name: true,
        keywords: true,
        description: true,
      },
    });

    const formattedAnimeCategories = animeCategories.map((ac) => {
      const term = (ac.name || "").toLowerCase().trim();
      const slugTerm = (ac.slug || "").toLowerCase().trim();

      const count = animeProducts.filter((p) => {
        const pName = (p.name || "").toLowerCase();
        const pDesc = (p.description || "").toLowerCase();
        const pKeywords = (p.keywords || "").toLowerCase();
        return (
          (term && (pName.includes(term) || pDesc.includes(term) || pKeywords.includes(term))) ||
          (slugTerm && (pName.includes(slugTerm) || pDesc.includes(slugTerm) || pKeywords.includes(slugTerm)))
        );
      }).length;

      return {
        id: 100000 + ac.id,
        animeCategoryId: ac.id,
        isAnimeCategory: true,
        name: ac.name,
        slug: ac.slug,
        description: `Frames Collection - ${ac.name}`,
        imageUrl: ac.imageUrl,
        order: 100 + (ac.order || 0),
        createdAt: ac.createdAt,
        updatedAt: ac.updatedAt,
        children: (ac.children || []).map(mapAnimeChildToBrowseChild),
        _count: {
          products: count,
        },
      };
    });

    const frameSeries = forAdmin
      ? formattedAnimeCategories
      : formattedAnimeCategories.filter((c) => !isHiddenFromShopBrowse(c));
    const mergedBrowse = dedupeCategoriesBySlug([...browsableShop, ...frameSeries]);
    res.json(
      forAdmin
        ? [...categories, ...formattedAnimeCategories]
        : sortBrowsableCategories(mergedBrowse)
    );
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get sub-categories of a main category by parent slug (public)
router.get("/subcategories/:slug", async (req, res) => {
  try {
    const parent = await prisma.category.findFirst({
      where: {
        slug: req.params.slug,
        parentId: null,
        isActive: true,
      },
    });

    if (!parent) {
      return res.json({ parent: null, subCategories: [] });
    }

    let subCategories = await prisma.category.findMany({
      where: { parentId: parent.id, isActive: true },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    });

    if (subCategories.length === 0) {
      const anime = await loadAnimeSubcategoriesByParentSlug(req.params.slug);
      if (anime.subCategories.length > 0) {
        return res.json({
          parent: parent || anime.parent,
          subCategories: anime.subCategories,
        });
      }
    }

    res.json({ parent, subCategories });
  } catch (error) {
    console.error("Error fetching subcategories:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get a main category with its active children by slug (public)
router.get("/by-slug/:slug", async (req, res) => {
  try {
    let category = await prisma.category.findFirst({
      where: {
        slug: req.params.slug,
        parentId: null,
        isActive: true,
      },
      include: {
        children: {
          where: { isActive: true },
          orderBy: [{ order: "asc" }, { name: "asc" }],
        },
      },
    });

    if (!category) {
      category = await prisma.category.findFirst({
        where: {
          slug: req.params.slug,
          parentId: null,
          isAnimeCategory: true,
        },
        include: {
          children: {
            where: { isActive: true },
            orderBy: [{ order: "asc" }, { name: "asc" }],
          },
        },
      });
    }

    if (!category) {
      const animeOnly = await prisma.animeCategory.findFirst({
        where: {
          slug: req.params.slug,
          parentId: null,
          isActive: true,
        },
        include: activeAnimeChildrenInclude,
      });
      if (animeOnly) {
        return res.json({
          id: 100000 + animeOnly.id,
          animeCategoryId: animeOnly.id,
          isAnimeCategory: true,
          name: animeOnly.name,
          slug: animeOnly.slug,
          imageUrl: animeOnly.imageUrl,
          order: animeOnly.order,
          isActive: animeOnly.isActive,
          parentId: null,
          children: (animeOnly.children || []).map(mapAnimeChildToBrowseChild),
        });
      }
      return res.status(404).json({ message: "Category not found" });
    }

    if (!category.children || category.children.length === 0) {
      const anime = await loadAnimeSubcategoriesByParentSlug(req.params.slug);
      if (anime.subCategories.length > 0) {
        category = {
          ...category,
          children: anime.subCategories.map(mapAnimeChildToBrowseChild),
        };
      }
    }

    res.json(category);
  } catch (error) {
    console.error("Error fetching category by slug:", error);
    res.status(500).json({ error: error.message });
  }
});

function summarizeProductForAdmin(p) {
  let images = [];
  try {
    images = p.images ? JSON.parse(p.images) : [];
  } catch {
    images = [];
  }
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    images,
    order: p.order,
    categories: (p.categories || []).map((pc) => ({
      ...pc.category,
      categoryId: pc.categoryId,
    })),
  };
}

// List products linked to a category (admin — for delete / reassign flow)
router.get("/:id/products", requireRole("admin"), async (req, res) => {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isFinite(categoryId)) {
      return res.status(400).json({ message: "Invalid category id" });
    }

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true, name: true, slug: true },
    });
    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    const products = await prisma.product.findMany({
      where: { categories: { some: { categoryId } } },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: {
        categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
      },
    });

    res.json({
      category,
      products: products.map(summarizeProductForAdmin),
      count: products.length,
    });
  } catch (error) {
    console.error("List category products error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Reassign products from one category to another (admin)
router.post("/:id/reassign-products", requireRole("admin"), async (req, res) => {
  try {
    const sourceCategoryId = Number(req.params.id);
    const targetCategoryId = Number(req.body?.targetCategoryId);
    const productIdsRaw = req.body?.productIds;

    if (!Number.isFinite(sourceCategoryId)) {
      return res.status(400).json({ message: "Invalid category id" });
    }
    if (!Number.isFinite(targetCategoryId)) {
      return res.status(400).json({ message: "targetCategoryId is required" });
    }
    if (targetCategoryId === sourceCategoryId) {
      return res.status(400).json({ message: "Choose a different target category" });
    }

    const [source, target] = await Promise.all([
      prisma.category.findUnique({ where: { id: sourceCategoryId } }),
      prisma.category.findUnique({ where: { id: targetCategoryId } }),
    ]);
    if (!source) {
      return res.status(404).json({ message: "Source category not found" });
    }
    if (!target) {
      return res.status(404).json({ message: "Target category not found" });
    }

    const productIds = Array.isArray(productIdsRaw)
      ? productIdsRaw.map(Number).filter((n) => Number.isFinite(n))
      : null;

    const links = await prisma.productCategory.findMany({
      where: {
        categoryId: sourceCategoryId,
        ...(productIds?.length ? { productId: { in: productIds } } : {}),
      },
      include: {
        product: {
          include: { categories: true },
        },
      },
    });

    if (!links.length) {
      return res.status(400).json({ message: "No products are linked to this category" });
    }

    await prisma.$transaction(async (tx) => {
      for (const link of links) {
        const { productId } = link;
        const alreadyHasTarget = link.product.categories.some((pc) => pc.categoryId === targetCategoryId);

        await tx.productCategory.delete({
          where: {
            productId_categoryId: { productId, categoryId: sourceCategoryId },
          },
        });

        if (!alreadyHasTarget) {
          await tx.productCategory.create({
            data: { productId, categoryId: targetCategoryId },
          });
        }
      }
    });

    invalidateCache("/categories");
    invalidateCache("/home");
    invalidateCache("/products");

    const remaining = await prisma.product.count({
      where: { categories: { some: { categoryId: sourceCategoryId } } },
    });

    res.json({
      message: `Reassigned ${links.length} product(s) to "${target.name}"`,
      reassignedCount: links.length,
      remainingOnCategory: remaining,
    });
  } catch (error) {
    console.error("Reassign category products error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get single category (public)
router.get("/:id", async (req, res) => {
  try {
    const rawId = Number(req.params.id);

    if (rawId >= 100000) {
      const animeCatId = rawId - 100000;
      const animeCat = await prisma.animeCategory.findUnique({
        where: { id: animeCatId },
      });

      if (!animeCat) {
        return res.status(404).json({ message: "Category not found" });
      }

      return res.json({
        id: rawId,
        animeCategoryId: animeCat.id,
        isAnimeCategory: true,
        name: animeCat.name,
        slug: animeCat.slug,
        description: `Frames Collection - ${animeCat.name}`,
        imageUrl: animeCat.imageUrl,
        order: 100 + (animeCat.order || 0),
        createdAt: animeCat.createdAt,
        updatedAt: animeCat.updatedAt,
      });
    }

    const category = await prisma.category.findUnique({
      where: { id: rawId },
      include: {
        products: {
          include: {
            product: { include: { variants: true, colors: true } },
          },
        },
        parent: { select: { id: true, name: true, slug: true } },
        children: { orderBy: [{ order: "asc" }, { name: "asc" }] },
      },
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.json(category);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create category (Admin only)
router.post("/", requireRole("admin"), upload.single("image"), async (req, res) => {
  try {
    invalidateCache("/categories");
    invalidateCache("/home");

    const { name, slug, description, order, isActive } = req.body;
    const parentIdRaw = req.body.parentId ?? req.body.parent_id;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Category name is required" });
    }

    const parentCheck = await validateCategoryParent(null, parentIdRaw);
    if (!parentCheck.ok) {
      return res.status(400).json({ message: parentCheck.error });
    }

    const finalSlug = slug && String(slug).trim() ? slugify(slug) : slugify(name);
    const slugCheck = await assertSlugUniqueForCategory({
      slug: finalSlug,
      parentId: parentCheck.parentId,
    });
    if (!slugCheck.ok) {
      return res.status(400).json({ message: slugCheck.error });
    }

    let imageUrl = null;
    if (req.file) {
      imageUrl = await getImageUrl(req.file);
    }

    const category = await prisma.category.create({
      data: {
        name: String(name).trim(),
        slug: finalSlug,
        description: description || null,
        imageUrl: imageUrl || null,
        order: order !== undefined && order !== null && order !== "" ? Number(order) : 0,
        parentId: parentCheck.parentId,
        isActive: parseBoolean(isActive, true),
      },
      include: categoryListInclude,
    });
    res.json(category);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(400).json({ message: "A category with this slug already exists under the selected parent" });
    }
    res.status(500).json({ error: error.message });
  }
});

// Update category (Admin only)
router.put("/:id", requireRole("admin"), upload.single("image"), async (req, res) => {
  try {
    invalidateCache("/categories");
    invalidateCache("/home");

    const id = Number(req.params.id);
    const { name, slug, description, existingImageUrl, order, isActive } = req.body;
    const parentIdRaw = req.body.parentId ?? req.body.parent_id;

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: "Category not found" });
    }

    let nextParentId = existing.parentId;
    if (parentIdRaw !== undefined) {
      const parentCheck = await validateCategoryParent(id, parentIdRaw);
      if (!parentCheck.ok) {
        return res.status(400).json({ message: parentCheck.error });
      }
      nextParentId = parentCheck.parentId;
    }

    const finalName = name != null && String(name).trim() ? String(name).trim() : existing.name;
    const finalSlug =
      slug != null && String(slug).trim()
        ? slugify(slug)
        : name
          ? slugify(name)
          : existing.slug;

    const slugCheck = await assertSlugUniqueForCategory({
      slug: finalSlug,
      parentId: nextParentId,
      excludeId: id,
    });
    if (!slugCheck.ok) {
      return res.status(400).json({ message: slugCheck.error });
    }

    let imageUrl = existingImageUrl || existing.imageUrl || null;
    if (req.file) {
      imageUrl = await getImageUrl(req.file);
    }

    const category = await prisma.category.update({
      where: { id },
      data: {
        name: finalName,
        slug: finalSlug,
        description: description !== undefined ? description || null : existing.description,
        imageUrl,
        order: order !== undefined && order !== null && order !== "" ? Number(order) : existing.order,
        parentId: nextParentId,
        ...(isActive !== undefined ? { isActive: parseBoolean(isActive, existing.isActive) } : {}),
      },
      include: categoryListInclude,
    });
    res.json(category);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(400).json({ message: "A category with this slug already exists under the selected parent" });
    }
    res.status(500).json({ error: error.message });
  }
});

// Update order for multiple categories (Admin only)
router.post("/reorder", requireRole("admin"), async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ message: "Items must be an array" });
    }

    invalidateCache("/categories");
    invalidateCache("/home");

    await prisma.$transaction(
      items.map((item) =>
        prisma.category.update({
          where: { id: Number(item.id) },
          data: { order: Number(item.order) },
        })
      )
    );

    res.json({ message: "Order updated successfully" });
  } catch (error) {
    console.error("Reorder categories error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete category (Admin only)
router.delete("/:id", requireRole("admin"), async (req, res) => {
  try {
    const categoryId = Number(req.params.id);

    const childCount = await prisma.category.count({
      where: { parentId: categoryId },
    });
    if (childCount > 0) {
      return res.status(400).json({
        message: `Cannot delete category. It has ${childCount} subcategory(ies). Delete or reassign them first.`,
      });
    }

    const productsCount = await prisma.product.count({
      where: { categories: { some: { categoryId } } },
    });

    if (productsCount > 0) {
      return res.status(400).json({
        code: "CATEGORY_HAS_PRODUCTS",
        categoryId,
        productsCount,
        message: `Cannot delete category. ${productsCount} product(s) are still using this category. Reassign those products to another category first.`,
      });
    }

    invalidateCache("/categories");
    invalidateCache("/home");

    await prisma.category.delete({
      where: { id: categoryId },
    });
    res.json({ message: "Category deleted successfully" });
  } catch (error) {
    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Cannot delete category. It is still being used by products or subcategories.",
      });
    }
    res.status(500).json({ error: error.message });
  }
});

export default router;
