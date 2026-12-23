import type { VendorCategoryView, VendorCounts } from "@ampm/core";
import { FilterChip } from "@ampm/ui";

export interface VendorCategoryChipsProps {
  /** Every category in its order; one that no vendor has is left out. */
  readonly categories: readonly VendorCategoryView[];
  readonly counts: VendorCounts | undefined;
  readonly categoryId: string | null;
  readonly onCategory: (categoryId: string | null) => void;
}

/**
 * What vendors do, as chips with how many do it (Admin-Vendors): everyone first, then each category some vendor of
 * the filtered list has. The one chosen stays, whatever the filters leave of it.
 *
 *   <VendorCategoryChips categories={categories} counts={counts} categoryId={null} onCategory={setCategoryId} />
 */
export function VendorCategoryChips({
  categories,
  counts,
  categoryId,
  onCategory,
}: VendorCategoryChipsProps) {
  const countOf = new Map(counts?.categories.map((one) => [one.categoryId, one.count]));
  return (
    <>
      <FilterChip
        label="Everyone"
        // The whole list's count, whatever is chosen below it.
        count={counts?.total}
        selected={categoryId === null}
        onPress={() => onCategory(null)}
        testID="vendors-category-all"
      />
      {categories
        .filter(({ id }) => countOf.has(id) || id === categoryId)
        .map(({ id, key, name }) => (
          <FilterChip
            key={id}
            label={name}
            count={countOf.get(id) ?? 0}
            selected={categoryId === id}
            onPress={() => onCategory(id)}
            testID={`vendors-category-${key}`}
          />
        ))}
    </>
  );
}
