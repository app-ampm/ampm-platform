import { useRouter } from "expo-router";
import { useState } from "react";

import { useMe, useMenus } from "@ampm/api-client";
import type { MenuListItem, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Grid, SectionError, Skeleton, Stack } from "@ampm/ui";

import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PartHeading } from "@/features/shown-versions/part-heading";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { weddingMenuHref } from "@/features/weddings/weddings.format";

import { MenuCard } from "./menu-card";
import { MenuSheet } from "./menu-sheet";
import { menusStanding } from "./menus.format";
import { useMenuPermissions } from "./use-menu-permissions";

const ADD = "Add a menu";

export interface WeddingMenusProps {
  readonly wedding: WeddingProjectStaffView;
}

interface CardsProps {
  readonly projectId: string;
  readonly menus: readonly MenuListItem[];
}

const Cards = ({ projectId, menus }: CardsProps) => (
  <Grid columns={{ base: 1, md: 2, xl: 3 }} gap={3.5}>
    {menus.map((menu) => (
      <MenuCard key={menu.id} projectId={projectId} menu={menu} />
    ))}
  </Grid>
);

const NoMenus = ({ onAdd }: { readonly onAdd: (() => void) | undefined }) => (
  <EmptyState
    icon="utensils"
    title="No menus yet"
    description={
      onAdd
        ? "Add one for each function that serves food. The family sees nothing until you share it."
        : "They show here once somebody adds one."
    }
    action={onAdd ? { label: ADD, variant: "primary", onPress: onAdd } : undefined}
    testID="menus-none"
  />
);

const MenusLoading = () => (
  <Stack gap={4.5} testID="menus-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-56 w-full rounded-3xl" />
  </Stack>
);

function OpenMenus({ wedding }: WeddingMenusProps) {
  const { canAdd } = useMenuPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const router = useRouter();
  const { data, isError, error, refetch } = useMenus(wedding.id);
  if (!data) {
    if (!isError) return <MenusLoading />;
    return <SectionError title="Menus" error={error} onRetry={() => void refetch()} />;
  }
  const { items } = data;
  const inUse = items.filter(({ status }) => status !== "closed");
  const away = items.filter(({ status }) => status === "closed");
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  const add = onAdd ? { label: ADD, onPress: onAdd, testID: "menu-add" } : undefined;
  return (
    <Stack gap={4.5} testID="wedding-menus">
      {items.length > 0 ? (
        <PartHeading title="Menus" standing={menusStanding(items)} add={add} />
      ) : (
        <PartHeading title="Menus" />
      )}
      {canAdd ? <OnHoldNote wedding={wedding} what="menus" /> : null}
      {items.length === 0 ? <NoMenus onAdd={onAdd} /> : null}
      {inUse.length > 0 ? <Cards projectId={wedding.id} menus={inUse} /> : null}
      <PutAwayFold count={away.length}>
        <Cards projectId={wedding.id} menus={away} />
      </PutAwayFold>
      {canAdd ? (
        <MenuSheet
          wedding={wedding}
          menu={null}
          isOpen={isAdding}
          onClose={() => setAdding(false)}
          onAdded={(menuId) => router.push(weddingMenuHref(wedding.id, menuId))}
        />
      ) : null}
    </Stack>
  );
}

/**
 * TW-35, what the guests of a wedding will eat (D-379): a card for each menu, those with the family
 * first, with how much is on it, for how many, and where its version stands. The family sees one from the day a
 * version of it is shared.
 *
 *   <WeddingMenus wedding={wedding} />
 */
export function WeddingMenus({ wedding }: WeddingMenusProps) {
  const { canOpen } = useMenuPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <MenusLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Menus aren’t part of your role" />;
  return <OpenMenus wedding={wedding} />;
}
