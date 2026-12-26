import { useState } from "react";

import { useLostProperty, useMe } from "@ampm/api-client";
import type { WeddingLostProperty, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PartHeading } from "@/features/shown-versions/part-heading";

import { LostPhotoWindow } from "./lost-item-photos";
import { LostItemSheet, type ItemAsk } from "./lost-item-sheet";
import { inTwo, openLine, openTitle } from "./lost-property.format";
import { OpenItems } from "./open-items";
import { ElsewhereSheet, OwnerSheet } from "./settle-sheets";
import { SettledItems } from "./settled-items";
import {
  useLostPropertyPermissions,
  type LostPropertyPermissions,
} from "./use-lost-property-permissions";
import { WriteDownSheet } from "./write-down-sheet";

export interface LostPropertyPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const LostLoading = () => (
  <Stack gap={4.5} testID="lost-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-80 w-full rounded-3xl" />
  </Stack>
);

/** Which sheet is open, and on what; one at a time (D-398). */
type OpenSheet =
  | { readonly sheet: "new" }
  | { readonly sheet: "item" | ItemAsk; readonly itemId: string }
  | { readonly sheet: "photo"; readonly itemId: string; readonly photoId: string };

interface AllProps {
  readonly projectId: string;
  readonly all: WeddingLostProperty;
  readonly may: LostPropertyPermissions;
}

interface SheetsProps extends AllProps {
  readonly open: OpenSheet | null;
  readonly onOpen: (open: OpenSheet | null) => void;
}

function LostSheets({ projectId, all, may, open, onOpen }: SheetsProps) {
  const { functions, items } = all;
  const itemId = open && "itemId" in open ? open.itemId : null;
  const item = items.find(({ id }) => id === itemId) ?? null;
  const on = (sheet: OpenSheet["sheet"]) => (open?.sheet === sheet ? item : null);
  const ask = open?.sheet === "claimed" || open?.sheet === "returned" ? open.sheet : null;
  const shared = { projectId, onClose: () => onOpen(null) };
  const toItem = (id: string): void => onOpen({ sheet: "item", itemId: id });
  return (
    <>
      <LostItemSheet
        {...{ ...shared, functions }}
        item={on("item")}
        canChange={may.canChange}
        onAsk={(sheet, { id }) => onOpen({ sheet, itemId: id })}
        onLook={(photoId) =>
          photoId && item && onOpen({ sheet: "photo", itemId: item.id, photoId })
        }
      />
      <WriteDownSheet
        {...{ ...shared, functions }}
        target={open?.sheet === "new" ? "new" : on("change")}
        onAdded={toItem}
      />
      <OwnerSheet {...shared} target={ask && item ? { ask, item } : null} />
      <ElsewhereSheet {...shared} item={on("disposed")} />
      {open?.sheet === "photo" && item ? (
        <LostPhotoWindow
          {...{ projectId, item }}
          photoId={open.photoId}
          canChange={may.canChange}
          onClose={() => toItem(item.id)}
        />
      ) : null}
    </>
  );
}

const NothingYet = ({ onAdd }: { readonly onAdd: (() => void) | undefined }) => (
  <EmptyState
    icon="search"
    title="Nothing was found yet"
    description="Whatever a guest leaves behind is written down here, with a photo, until they have it back."
    action={onAdd && { label: "Something was found", onPress: onAdd }}
    testID="lost-none"
  />
);

function AllFound(props: AllProps) {
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { all, may } = props;
  const { open: waiting, settled } = inTwo(all.items);
  const add = (): void => setOpen({ sheet: "new" });
  const list = {
    functions: all.functions,
    onOpen: (itemId: string) => setOpen({ sheet: "item", itemId }),
  };
  const button = { label: "Something was found", onPress: add, testID: "lost-add" };
  return (
    <>
      {all.items.length === 0 ? (
        <>
          <PartHeading title="Lost and found" />
          <NothingYet onAdd={may.canAdd ? add : undefined} />
        </>
      ) : (
        <>
          <PartHeading
            title={openTitle(waiting.length)}
            standing={openLine(waiting)}
            add={may.canAdd ? button : undefined}
          />
          <OpenItems {...list} items={waiting} />
          <SettledItems {...list} items={settled} />
        </>
      )}
      <LostSheets {...props} open={open} onOpen={setOpen} />
    </>
  );
}

function FoundOf({ projectId, may }: Omit<AllProps, "all">) {
  const { data, isError, error, refetch } = useLostProperty(projectId);
  if (!data) {
    if (!isError) return <LostLoading />;
    return <SectionError title="Lost and found" error={error} onRetry={() => void refetch()} />;
  }
  return (
    <Stack gap={4.5} testID="wedding-lost-property">
      <AllFound {...{ projectId, may }} all={data} />
    </Stack>
  );
}

/**
 * TW-45, what was found at a wedding (D-425): each with a photo and where it is kept, until its owner has it back or it went
 * elsewhere. A wedding is closed once nothing waits here (AC-15.2).
 *
 *   <LostPropertyPage wedding={wedding} />
 */
export function LostPropertyPage({ wedding }: LostPropertyPageProps) {
  const may = useLostPropertyPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <LostLoading />;
  if (!may.canOpen) {
    return <EmptyState icon="lock" title="Lost and found isn’t part of your role" />;
  }
  return <FoundOf projectId={wedding.id} may={may} />;
}
