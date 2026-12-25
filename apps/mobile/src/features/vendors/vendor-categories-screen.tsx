import { useState, type ReactNode } from "react";

import { useVendorCategories, useVendorCounts } from "@ampm/api-client";
import type { VendorCategoryView, VendorCounts } from "@ampm/core";
import {
  Button,
  EmptyState,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { ListChip } from "@/features/admin/list-chip";
import { choiceSummary, RETIRED_NOTE } from "@/features/admin/reference-data.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorCategorySheet, type CategoryTarget } from "./vendor-category-sheet";
import { vendorCountWords, VENDORS_OFF } from "./vendors.format";

const countIn = (counts: VendorCounts | undefined, categoryId: string): number =>
  counts?.categories.find((category) => category.categoryId === categoryId)?.count ?? 0;

interface CategoryChipsProps {
  readonly categories: readonly VendorCategoryView[];
  readonly counts: VendorCounts | undefined;
  readonly onOpen: (target: CategoryTarget) => void;
}

/** The categories as pills, retired ones dashed; pressing one opens it, for whoever keeps them. */
function CategoryChips({ categories, counts, onOpen }: CategoryChipsProps) {
  const { canEditCategories } = useVendorPermissions();
  return (
    <Row gap={2} wrap className="pt-1">
      {categories.map((category) => (
        <ListChip
          key={category.id}
          label={category.name}
          isRetired={!category.isActive}
          onPress={canEditCategories ? () => onOpen(category) : undefined}
          accessibilityLabel={choiceSummary(
            category.name,
            category.isActive,
            vendorCountWords(countIn(counts, category.id)),
          )}
          testID={`vendor-category-${category.key}`}
        />
      ))}
      {canEditCategories ? (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={() => onOpen("new")}
          testID="vendor-category-add"
        >
          Add
        </Button>
      ) : null}
    </Row>
  );
}

function CategoriesPanel({ categories }: Pick<CategoryChipsProps, "categories">) {
  const [target, setTarget] = useState<CategoryTarget | null>(null);
  const counts = useVendorCounts({}).data;
  return (
    <Panel title="Kinds of work" testID="vendor-categories">
      <Text tone="muted">
        Each vendor has one it does first, and any others. They narrow the list, and name what a
        wedding needs.
      </Text>
      <CategoryChips categories={categories} counts={counts} onOpen={setTarget} />
      {categories.some(({ isActive }) => !isActive) ? (
        <Text tone="muted" className="text-md">
          {RETIRED_NOTE}
        </Text>
      ) : null}
      <VendorCategorySheet
        target={target}
        vendorCount={target === null || target === "new" ? 0 : countIn(counts, target.id)}
        onClose={() => setTarget(null)}
      />
    </Panel>
  );
}

function CategoriesBody() {
  const goToSignIn = useGoToSignIn();
  const categories = useVendorCategories();
  if (categories.data) return <CategoriesPanel categories={categories.data.items} />;
  if (categories.isError) {
    return (
      <QueryErrorState
        error={categories.error}
        onRetry={() => void categories.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to open this list" }}
      />
    );
  }
  return <Skeleton className="h-48 w-full rounded-3xl" testID="vendor-categories-loading" />;
}

/**
 * What vendors do for a wedding (TW-93, D-328): the list the vendors are sorted by, the Vendor Coordinator's and the
 * Super Admin's to change. One no longer offered stays on the vendors that have it.
 *
 *   <VendorCategoriesScreen tabBar={<AppTabBar />} />
 */
export function VendorCategoriesScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const back = useBackTo("/vendors");
  const isListed = useIsListed(false);
  const { isOff } = useVendorPermissions();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="What vendors do"
          onBack={isListed ? undefined : back}
          backLabel="Back to the vendors"
        />
      }
    >
      {isOff ? <EmptyState {...VENDORS_OFF} testID="vendors-off" /> : <CategoriesBody />}
    </Screen>
  );
}
