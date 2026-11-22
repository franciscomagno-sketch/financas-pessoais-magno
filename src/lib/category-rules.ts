export type CategoryType = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  active: boolean;
}

export type CategoryRuleError =
  | "invalid_category"
  | "invalid_id"
  | "invalid_name"
  | "invalid_type"
  | "category_id_exists"
  | "category_not_found"
  | "category_in_use";

export type CategoryRuleResult =
  | { valid: true; categories: Category[]; category?: Category }
  | { valid: false; error: CategoryRuleError };

function isCategoryType(value: unknown): value is CategoryType {
  return value === "income" || value === "expense";
}

function hasValidCategories(categories: readonly Category[]): boolean {
  if (!Array.isArray(categories)) return false;

  const ids = new Set<string>();
  for (const category of categories) {
    if (
      !category ||
      typeof category.id !== "string" ||
      !category.id.trim() ||
      typeof category.name !== "string" ||
      !category.name.trim() ||
      !isCategoryType(category.type) ||
      typeof category.active !== "boolean" ||
      ids.has(category.id)
    ) {
      return false;
    }
    ids.add(category.id);
  }
  return true;
}

/** Creates an active income or expense category without changing the input. */
export function createCategory(
  categories: readonly Category[],
  input: { id: string; name: string; type: CategoryType },
): CategoryRuleResult {
  if (!hasValidCategories(categories)) {
    return { valid: false, error: "invalid_category" };
  }
  if (!input || typeof input.id !== "string" || !input.id.trim()) {
    return { valid: false, error: "invalid_id" };
  }
  if (categories.some((category) => category.id === input.id)) {
    return { valid: false, error: "category_id_exists" };
  }
  if (typeof input.name !== "string" || !input.name.trim()) {
    return { valid: false, error: "invalid_name" };
  }
  if (!isCategoryType(input.type)) {
    return { valid: false, error: "invalid_type" };
  }

  const category: Category = {
    id: input.id,
    name: input.name.trim(),
    type: input.type,
    active: true,
  };
  return { valid: true, category, categories: [...categories, category] };
}

/** Renames a category while preserving its type and active state. */
export function updateCategoryName(
  categories: readonly Category[],
  categoryId: string,
  name: string,
): CategoryRuleResult {
  if (!hasValidCategories(categories)) {
    return { valid: false, error: "invalid_category" };
  }
  if (typeof categoryId !== "string" || !categoryId.trim()) {
    return { valid: false, error: "invalid_id" };
  }
  if (typeof name !== "string" || !name.trim()) {
    return { valid: false, error: "invalid_name" };
  }
  const current = categories.find((category) => category.id === categoryId);
  if (!current) return { valid: false, error: "category_not_found" };

  const category: Category = { ...current, name: name.trim() };
  return {
    valid: true,
    category,
    categories: categories.map((item) =>
      item.id === categoryId ? category : item,
    ),
  };
}

/** Activates or deactivates a category without changing the input. */
export function setCategoryActive(
  categories: readonly Category[],
  categoryId: string,
  active: boolean,
): CategoryRuleResult {
  if (!hasValidCategories(categories)) {
    return { valid: false, error: "invalid_category" };
  }
  if (typeof categoryId !== "string" || !categoryId.trim()) {
    return { valid: false, error: "invalid_id" };
  }
  if (typeof active !== "boolean") {
    return { valid: false, error: "invalid_category" };
  }
  const current = categories.find((category) => category.id === categoryId);
  if (!current) return { valid: false, error: "category_not_found" };

  const category: Category = { ...current, active };
  return {
    valid: true,
    category,
    categories: categories.map((item) =>
      item.id === categoryId ? category : item,
    ),
  };
}

/** Deletes only unused categories; callers must provide the category IDs in use. */
export function deleteCategory(
  categories: readonly Category[],
  categoryId: string,
  usedCategoryIds: readonly string[],
): CategoryRuleResult {
  if (!hasValidCategories(categories)) {
    return { valid: false, error: "invalid_category" };
  }
  if (typeof categoryId !== "string" || !categoryId.trim()) {
    return { valid: false, error: "invalid_id" };
  }
  if (!Array.isArray(usedCategoryIds)) {
    return { valid: false, error: "invalid_category" };
  }
  if (!categories.some((category) => category.id === categoryId)) {
    return { valid: false, error: "category_not_found" };
  }
  if (usedCategoryIds.includes(categoryId)) {
    return { valid: false, error: "category_in_use" };
  }

  return {
    valid: true,
    categories: categories.filter((category) => category.id !== categoryId),
  };
}
