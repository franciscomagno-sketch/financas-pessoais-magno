import { describe, expect, it } from "vitest";
import {
  createCategory,
  deleteCategory,
  setCategoryActive,
  updateCategoryName,
  type Category,
} from "./category-rules";

const initial: Category[] = [
  { id: "food", name: "Alimentação", type: "expense", active: true },
  { id: "salary", name: "Salário", type: "income", active: false },
];
const copy = () => initial.map((category) => ({ ...category }));

describe("category rules", () => {
  it("creates a trimmed active category without mutating the input", () => {
    const before = copy();
    const result = createCategory(initial, {
      id: "transport",
      name: "  Transporte  ",
      type: "expense",
    });
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.category).toEqual({
      id: "transport",
      name: "Transporte",
      type: "expense",
      active: true,
    });
    expect(result.categories).toHaveLength(3);
    expect(initial).toEqual(before);
  });

  it("rejects duplicate IDs, blank names, and unsupported types", () => {
    expect(createCategory(initial, { id: "food", name: "Outra", type: "expense" }))
      .toEqual({ valid: false, error: "category_id_exists" });
    expect(createCategory(initial, { id: "new", name: "  ", type: "expense" }))
      .toEqual({ valid: false, error: "invalid_name" });
    expect(createCategory(initial, {
      id: "new",
      name: "Outra",
      type: "transfer" as unknown as "expense",
    })).toEqual({ valid: false, error: "invalid_type" });
  });

  it("renames a category and preserves its type, active state, and inputs", () => {
    const before = copy();
    const result = updateCategoryName(initial, "salary", "  Renda  ");
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.category).toEqual({
      id: "salary",
      name: "Renda",
      type: "income",
      active: false,
    });
    expect(result.categories[0]).toEqual(initial[0]);
    expect(initial).toEqual(before);
  });

  it("rejects blank names and unknown IDs when renaming", () => {
    expect(updateCategoryName(initial, "salary", " ")).toEqual({
      valid: false,
      error: "invalid_name",
    });
    expect(updateCategoryName(initial, "missing", "Renda")).toEqual({
      valid: false,
      error: "category_not_found",
    });
  });

  it("activates and deactivates categories without mutating inputs", () => {
    const before = copy();
    const off = setCategoryActive(initial, "food", false);
    expect(off.valid).toBe(true);
    if (off.valid) expect(off.category?.active).toBe(false);
    const on = setCategoryActive(initial, "salary", true);
    expect(on.valid).toBe(true);
    if (on.valid) expect(on.category?.active).toBe(true);
    expect(initial).toEqual(before);
  });

  it("deletes unused categories and blocks deletion when in use", () => {
    const before = copy();
    const removed = deleteCategory(initial, "food", []);
    expect(removed.valid).toBe(true);
    if (removed.valid) expect(removed.categories).toEqual([initial[1]]);
    expect(deleteCategory(initial, "food", ["food"])).toEqual({
      valid: false,
      error: "category_in_use",
    });
    expect(initial).toEqual(before);
  });
});
