import prisma from "../prisma.js";

export const VIRTUAL_BROWSE_CATEGORY_OFFSET = 100000;

/**
 * Maps admin/browse category ids (including 100000 + animeCategory.id) to real Category.id rows for ProductCategory links.
 */
export async function resolveProductCategoryIds(rawIds) {
  const input = [
    ...new Set(
      (Array.isArray(rawIds) ? rawIds : [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0)
    ),
  ];

  const resolved = [];
  for (const id of input) {
    if (id < VIRTUAL_BROWSE_CATEGORY_OFFSET) {
      resolved.push(id);
      continue;
    }
    const shopId = await ensureShopCategoryForVirtualBrowseId(id);
    if (shopId != null) resolved.push(shopId);
  }

  return [...new Set(resolved)];
}

async function ensureShopCategoryForVirtualBrowseId(virtualId) {
  const animeCatId = virtualId - VIRTUAL_BROWSE_CATEGORY_OFFSET;
  const animeCat = await prisma.animeCategory.findUnique({
    where: { id: animeCatId },
    select: { id: true, name: true, slug: true, imageUrl: true, order: true },
  });
  if (!animeCat?.slug) return null;

  let cat = await prisma.category.findFirst({
    where: { slug: animeCat.slug, parentId: null },
    select: { id: true, slug: true },
  });

  if (!cat) {
    cat = await prisma.category.create({
      data: {
        name: animeCat.name,
        slug: animeCat.slug,
        description: `Frames Collection - ${animeCat.name}`,
        imageUrl: animeCat.imageUrl || null,
        order: 100 + (animeCat.order || 0),
        isActive: true,
      },
      select: { id: true, slug: true },
    });
  }

  return cat.id;
}