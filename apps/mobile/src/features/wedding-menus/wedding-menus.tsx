import { useRouter } from "expo-router";
import { useState } from "react";

import { useMe, useMenus } from "@ampm/api-client";
import type { MenuListItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, SectionError, Skeleton } from "@ampm/ui";

import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingMenuHref } from "@/features/weddings/weddings.format";

import { MenuSheet } from "./menu-sheet";
import { MenuTile } from "./menu-tile";
import { menusStanding } from "./menus.format";
import { useMenuPermissions } from "./use-menu-permissions";

const ADD = "Add a menu";

/** Two beside each other from a tablet up, as a wedding's functions stand (AFuncsTeam). */
const TWO = { base: 1, md: 2, lg: 2 } as const;

export interface WeddingMenusProps {
  readonly wedding: WeddingProjectStaffView;
}

interface TilesProps {
  readonly projectId: string;
  readonly menus: readonly MenuListItem[];
}

const Tiles = ({ projectId, menus }: TilesProps) => (
  <Grid columns={TWO} gap={5}>
    {menus.map((menu) => (
      <MenuTile key={menu.id} projectId={projectId} menu={menu} />
    ))}
  </Grid>
);

/** Those in use, in the order the server gives them, and those put away under them. */
function MenusBody({ projectId, menus }: TilesProps) {
  const inUse = menus.filter(({ status }) => status !== "closed");
  const away = menus.filter(({ status }) => status === "closed");
  return (
    <>
      {inUse.length > 0 ? <Tiles projectId={projectId} menus={inUse} /> : null}
      <PutAwayFold count={away.length}>
        <Tiles projectId={projectId} menus={away} />
      </PutAwayFold>
    </>
  );
}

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
  <Grid columns={TWO} gap={5} testID="menus-loading">
    <Skeleton className="h-48 w-full rounded-md" />
    <Skeleton className="h-48 w-full rounded-md" />
  </Grid>
);

interface AddingProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** The sheet for a new one, whose own page opens once it is there. */
function AddMenu({ wedding, isOpen, onClose }: WeddingMenusProps & AddingProps) {
  const router = useRouter();
  return (
    <MenuSheet
      wedding={wedding}
      menu={null}
      isOpen={isOpen}
      onClose={onClose}
      onAdded={(menuId) => router.push(weddingMenuHref(wedding.id, menuId))}
    />
  );
}

function OpenMenus({ wedding }: WeddingMenusProps) {
  const { canAdd } = useMenuPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const { data, isError, error, refetch } = useMenus(wedding.id);
  const items = data?.items ?? [];
  const hasSome = items.length > 0;
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="menus"
        line={hasSome ? `${weddingDays(wedding)}. ${menusStanding(items)}` : undefined}
        actions={
          hasSome && onAdd ? (
            <Button onPress={onAdd} testID="menu-add">
              {ADD}
            </Button>
          ) : undefined
        }
      />
      {canAdd && data ? <OnHoldNote wedding={wedding} what="menus" /> : null}
      {!data && !isError ? <MenusLoading /> : null}
      {!data && isError ? (
        <SectionError title="Menus" error={error} onRetry={() => void refetch()} />
      ) : null}
      {data && !hasSome ? <NoMenus onAdd={onAdd} /> : null}
      {hasSome ? <MenusBody projectId={wedding.id} menus={items} /> : null}
      {canAdd ? (
        <AddMenu wedding={wedding} isOpen={isAdding} onClose={() => setAdding(false)} />
      ) : null}
    </>
  );
}

/**
 * TW-35, what the guests of a wedding will eat (D-379): a panel for each menu in a grid of two, as its functions stand
 * (AFuncsTeam), with how much is on it, for how many, and where its version is; those with the family come first. The
 * family sees one from the day a version of it is shared.
 *
 *   <WeddingMenus wedding={wedding} />
 */
export function WeddingMenus({ wedding }: WeddingMenusProps) {
  const { canOpen } = useMenuPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenMenus wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="menus" />
      {isKnown ? (
        <EmptyState icon="lock" title="Menus aren’t part of your role" />
      ) : (
        <MenusLoading />
      )}
    </>
  );
}
