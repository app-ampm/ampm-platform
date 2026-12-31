import { useRouter, type Href } from "expo-router";
import { useState } from "react";

import { useDesigns, useMenus, useWeddingVendors } from "@ampm/api-client";
import type {
  DesignListItem,
  MenuListItem,
  VendorOptionItem,
  WeddingFunction,
  WeddingProjectStaffView,
} from "@ampm/core";
import { Button, ListItem, Row, Text, type StatusTone } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { designChip } from "@/features/wedding-designs/designs.format";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { MenuSheet } from "@/features/wedding-menus/menu-sheet";
import { menuChip, sizeWords } from "@/features/wedding-menus/menus.format";
import { useMenuPermissions } from "@/features/wedding-menus/use-menu-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import { isGone, optionChip } from "@/features/wedding-vendors/vendor-options.format";
import {
  weddingDesignHref,
  weddingMenuHref,
  weddingVendorHref,
} from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

/** One thing the function is made of, whatever it is: a vendor, a design, a menu. */
interface PartOfIt {
  readonly id: string;
  readonly href: Href;
  readonly title: string;
  readonly detail: string | undefined;
  readonly mark: { readonly label: string; readonly tone?: StatusTone | undefined };
  readonly testID: string;
}

interface Read {
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly refetch: () => unknown;
}

export interface OnThisFunctionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly fn: Pick<WeddingFunction, "id" | "name" | "status">;
}

const vendorPart = (projectId: string, option: VendorOptionItem): PartOfIt => ({
  id: option.id,
  href: weddingVendorHref(projectId, option.id),
  title: option.vendor.name,
  detail: option.category.name,
  mark: optionChip(option),
  testID: `function-vendor-${option.id}`,
});

const designPart = (projectId: string, design: DesignListItem): PartOfIt => ({
  id: design.id,
  href: weddingDesignHref(projectId, design.id),
  title: design.title,
  detail: "Design",
  mark: designChip(design, new Date()),
  testID: `function-design-${design.id}`,
});

const menuPart = (projectId: string, menu: MenuListItem): PartOfIt => ({
  id: menu.id,
  href: weddingMenuHref(projectId, menu.id),
  title: menu.title,
  detail: sizeWords({ current: menu.current, numbers: null }) ?? "Menu",
  mark: menuChip(menu, new Date()),
  testID: `function-menu-${menu.id}`,
});

/** Who and what it takes, each from the list the reader may open anyway: vendors, then designs, then menus. */
function useParts({ wedding, fn }: OnThisFunctionProps) {
  const { id } = wedding;
  const vendors = useWeddingVendors(id, { enabled: useVendorOptionPermissions(wedding).canOpen });
  const designs = useDesigns(id, { enabled: useDesignPermissions(wedding).canOpen });
  const menus = useMenus(id, { enabled: useMenuPermissions(wedding).canOpen });
  const isOfIt = (of: { readonly function: { readonly id: string } | null }): boolean =>
    of.function?.id === fn.id;
  const parts: readonly PartOfIt[] = [
    ...(vendors.data?.items ?? [])
      .filter((option) => isOfIt(option) && !isGone(option))
      .map((option) => vendorPart(id, option)),
    ...(designs.data?.items ?? [])
      .filter((design) => isOfIt(design) && design.status !== "archived")
      .map((design) => designPart(id, design)),
    ...(menus.data?.items ?? [])
      .filter((menu) => isOfIt(menu) && menu.status !== "closed")
      .map((menu) => menuPart(id, menu)),
  ];
  const asked: readonly Read[] = [vendors, designs, menus];
  return {
    parts,
    failed: asked.filter(({ isError }) => isError),
    isLoading: asked.some(({ isLoading }) => isLoading),
  };
}

function PartRow({ part }: { readonly part: PartOfIt }) {
  const link = usePageLink();
  const { title, detail, mark, href, testID } = part;
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={detail}
      trailing={<StatusMark {...mark} />}
      showChevron
      {...link(href)}
      accessibilityLabel={[title, detail, mark.label].filter(Boolean).join(", ")}
      testID={testID}
    />
  );
}

/** The list would read as whole without it. */
function NotAllOfIt({ failed }: { readonly failed: readonly Read[] }) {
  if (failed.length === 0) return null;
  return (
    <Row gap={3} justify="between" align="center" wrap testID="function-parts-failed">
      <Text className="shrink text-md">Some of it didn’t load.</Text>
      <Button
        variant="link"
        size="sm"
        onPress={() => failed.forEach(({ refetch }) => void refetch())}
      >
        Try again
      </Button>
    </Row>
  );
}

function AddMenu({ wedding, fn }: OnThisFunctionProps) {
  const router = useRouter();
  const [isAdding, setAdding] = useState(false);
  return (
    <>
      <Button
        variant="link"
        size="sm"
        onPress={() => setAdding(true)}
        accessibilityLabel={`Add a menu for ${fn.name}`}
        testID="function-menu-add"
      >
        Add a menu
      </Button>
      <MenuSheet
        wedding={wedding}
        menu={null}
        functionId={fn.id}
        isOpen={isAdding}
        onClose={() => setAdding(false)}
        onAdded={(menuId) => router.push(weddingMenuHref(wedding.id, menuId))}
      />
    </>
  );
}

/**
 * Who and what a function takes, on its own page (AFuncTeam's "On this function", AC-08.1, D-379): the vendors, designs
 * and menus that are for it, each with where it stands and the way to its page, and the way to add a menu. Nothing
 * where there is none of it to read or to add.
 *
 *   <OnThisFunction wedding={wedding} fn={fn} />
 */
export function OnThisFunction({ wedding, fn }: OnThisFunctionProps) {
  const { parts, failed, isLoading } = useParts({ wedding, fn });
  const mayAdd = useMenuPermissions(wedding).canAdd && fn.status !== "cancelled";
  const isEmpty = parts.length === 0 && failed.length === 0;
  if (isEmpty && !mayAdd) return null;
  return (
    <Panel
      title="On this function"
      trailing={mayAdd ? <AddMenu wedding={wedding} fn={fn} /> : undefined}
      testID="on-this-function"
    >
      {parts.length > 0 ? (
        <RowList>
          {parts.map((part) => (
            <PartRow key={part.id} part={part} />
          ))}
        </RowList>
      ) : null}
      {isEmpty && !isLoading ? (
        <Text className="text-md">No vendor, design or menu is for it yet.</Text>
      ) : null}
      <NotAllOfIt failed={failed} />
    </Panel>
  );
}
