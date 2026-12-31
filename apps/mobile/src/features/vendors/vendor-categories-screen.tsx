import { useState, type ReactNode } from "react";

import { useVendorCategories, useVendorCounts } from "@ampm/api-client";
import type { VendorCategoryView, VendorCounts } from "@ampm/core";
import {
  Button,
  EmptyState,
  ListItem,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Section,
  Skeleton,
  Text,
} from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { RowList } from "@/components/row-list";
import { choiceSummary } from "@/features/admin/reference-data.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorCategorySheet, type CategoryTarget } from "./vendor-category-sheet";
import { vendorCountWords, VENDORS_OFF } from "./vendors.format";

const countIn = (counts: VendorCounts | undefined, categoryId: string): number =>
  counts?.categories.find((category) => category.categoryId === categoryId)?.count ?? 0;

interface CategoryRowProps {
  readonly category: VendorCategoryView;
  readonly counts: VendorCounts | undefined;
  /** Left out for a reader who may not change the list. */
  readonly onOpen: (() => void) | undefined;
}

/** One kind of work and how many do it; pressing it opens it, for whoever keeps the list. */
function CategoryRow({ category, counts, onOpen }: CategoryRowProps) {
  const { key, name, isActive } = category;
  const has = vendorCountWords(countIn(counts, category.id));
  return (
    <ListItem
      tone="plain"
      title={name}
      subtitle={isActive ? undefined : "No longer offered. The vendors that have it keep it."}
      trailing={counts ? <Text className="text-md">{has}</Text> : undefined}
      showChevron={onOpen !== undefined}
      onPress={onOpen}
      accessibilityLabel={choiceSummary(name, isActive, has)}
      testID={`vendor-category-${key}`}
    />
  );
}

function CategoriesBody({ onOpen }: { readonly onOpen: (target: CategoryTarget) => void }) {
  const goToSignIn = useGoToSignIn();
  const { canEditCategories } = useVendorPermissions();
  const categories = useVendorCategories();
  const counts = useVendorCounts({}).data;
  if (categories.isPending) {
    return <Skeleton className="h-96 w-full rounded-md" testID="vendor-categories-loading" />;
  }
  if (!categories.data) {
    return (
      <QueryErrorState
        error={categories.error}
        onRetry={() => void categories.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to open this list" }}
      />
    );
  }
  return (
    <PageColumns
      look="close"
      main={
        <Section title="Kinds of work" testID="vendor-categories">
          <RowList>
            {categories.data.items.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                counts={counts}
                onOpen={canEditCategories ? () => onOpen(category) : undefined}
              />
            ))}
          </RowList>
        </Section>
      }
      side={
        <NotePanel
          icon="info"
          title="What the list is for"
          text="Each vendor has one it does first, and any others. They narrow the list of vendors, and name what a wedding needs."
        />
      }
    />
  );
}

/** The one gold button, for whoever keeps the list. */
function AddButton({ onPress }: { readonly onPress: () => void }) {
  const { isOff, canEditCategories } = useVendorPermissions();
  if (isOff || !canEditCategories) return null;
  return (
    <Button onPress={onPress} testID="vendor-category-add">
      Add a kind of work
    </Button>
  );
}

/** The sheet, over the page: it says how many vendors get the new name with a change. */
function CategorySheet({
  target,
  onClose,
}: {
  readonly target: CategoryTarget | null;
  readonly onClose: () => void;
}) {
  const counts = useVendorCounts({}).data;
  const isOne = target !== null && target !== "new";
  return (
    <VendorCategorySheet
      target={target}
      vendorCount={isOne ? countIn(counts, target.id) : 0}
      onClose={onClose}
    />
  );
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
  const [target, setTarget] = useState<CategoryTarget | null>(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="What vendors do"
          onBack={isListed ? undefined : back}
          backLabel="All vendors"
          actions={<AddButton onPress={() => setTarget("new")} />}
        />
      }
    >
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : (
        <>
          <CategoriesBody onOpen={setTarget} />
          <CategorySheet target={target} onClose={() => setTarget(null)} />
        </>
      )}
    </Screen>
  );
}
