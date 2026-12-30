/** Resolve category ids selected in admin to ids we can send to the API (includes browse ids ≥ 100000). */
export function resolveSubmitCategoryIds(selectedCategories, browsableCategories) {
  const allowed = new Set(
    browsableCategories.map((c) => Number(c.id)).filter((id) => Number.isFinite(id) && id > 0)
  );
  return [
    ...new Set(
      selectedCategories.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0 && allowed.has(id))
    ),
  ];
}