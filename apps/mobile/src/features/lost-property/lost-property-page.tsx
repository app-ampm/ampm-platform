import { useState } from "react";
import { View } from "react-native";

import { useLostProperty, useMe } from "@ampm/api-client";
import type { LostItem, WeddingLostProperty, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { DayButton } from "@/features/wedding-day/day-button";
import { useChosen } from "@/features/wedding-day/use-chosen";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { LostItemPanel, type ItemAsk } from "./lost-item-panel";
import { LostPhotoWindow } from "./lost-item-photos";
import { OpenItems, SettledItems } from "./lost-lists";
import { inTwo, openTitle } from "./lost-property.format";
import { ElsewhereSheet, OwnerSheet } from "./settle-sheets";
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
    <Skeleton className="h-36 w-full" />
    <Skeleton className="h-96 w-full" />
  </Stack>
);

/** Which sheet is open, and on what; one at a time (D-398). */
type OpenSheet =
  | { readonly sheet: "new" }
  | { readonly sheet: ItemAsk; readonly itemId: string }
  | { readonly sheet: "photo"; readonly itemId: string; readonly photoId: string };

interface AllProps extends LostPropertyPageProps {
  readonly all: WeddingLostProperty;
  readonly may: LostPropertyPermissions;
}

interface SheetsProps extends AllProps {
  readonly open: OpenSheet | null;
  readonly onClose: () => void;
  /** Something new stands on the list. */
  readonly onAdded: (itemId: string) => void;
}

function LostSheets({ wedding, all, may, open, onClose, onAdded }: SheetsProps) {
  const { functions, items } = all;
  const itemId = open && "itemId" in open ? open.itemId : null;
  const item = items.find(({ id }) => id === itemId) ?? null;
  const on = (sheet: OpenSheet["sheet"]) => (open?.sheet === sheet ? item : null);
  const ask = open?.sheet === "claimed" || open?.sheet === "returned" ? open.sheet : null;
  const shared = { projectId: wedding.id, onClose };
  return (
    <>
      <WriteDownSheet
        {...{ ...shared, functions, onAdded }}
        target={open?.sheet === "new" ? "new" : on("change")}
      />
      <OwnerSheet {...shared} target={ask && item ? { ask, item } : null} />
      <ElsewhereSheet {...shared} item={on("disposed")} />
      {open?.sheet === "photo" && item ? (
        <LostPhotoWindow
          {...{ ...shared, item }}
          photoId={open.photoId}
          canChange={may.canChange}
        />
      ) : null}
    </>
  );
}

interface FoundHeadProps extends LostPropertyPageProps {
  readonly title?: string | undefined;
  /** Left out for whoever may not. */
  readonly onAdd?: (() => void) | undefined;
  /** Nothing is written down yet: the page asks for the first. */
  readonly isFirst?: boolean | undefined;
}

const FoundHead = ({ wedding, title, onAdd, isFirst = false }: FoundHeadProps) => (
  <WeddingHead
    wedding={wedding}
    section="lost-and-found"
    title={title}
    actions={
      onAdd ? (
        <DayButton variant={isFirst ? "primary" : "secondary"} onPress={onAdd} testID="lost-add">
          Something was found
        </DayButton>
      ) : undefined
    }
  />
);

const NothingYet = () => (
  <EmptyState
    icon="search"
    title="Nothing was found yet"
    description="Whatever a guest leaves behind is written down here, with a photo, until they have it back."
    testID="lost-none"
  />
);

interface ListProps extends AllProps {
  /** Null while nothing waits and none was pressed. */
  readonly item: LostItem | null;
  readonly panel: ReturnType<typeof useChosen>["panel"];
  readonly onChoose: (itemId: string) => void;
  readonly onOpen: (open: OpenSheet) => void;
}

/** What waits and what is settled, beside the first that waits, or the one that was pressed. */
function FoundList({ wedding, all, may, item, panel, onChoose, onOpen }: ListProps) {
  const { functions } = all;
  const { open, settled } = inTwo(all.items);
  const list = { functions, onOpen: onChoose };
  return (
    <PageColumns
      look="close"
      main={
        <>
          <OpenItems {...list} items={open} />
          <SettledItems {...list} items={settled} />
        </>
      }
      side={
        item ? (
          <View ref={panel}>
            <LostItemPanel
              {...{ projectId: wedding.id, functions, item }}
              canChange={may.canChange}
              onAsk={(sheet) => onOpen({ sheet, itemId: item.id })}
              onLook={(photoId) => onOpen({ sheet: "photo", itemId: item.id, photoId })}
            />
          </View>
        ) : null
      }
    />
  );
}

function AllFound(props: AllProps) {
  const { wedding, all, may } = props;
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { chosenId, choose, panel } = useChosen();
  const waiting = inTwo(all.items).open;
  const item = all.items.find(({ id }) => id === chosenId) ?? waiting[0] ?? null;
  const add = may.canAdd ? () => setOpen({ sheet: "new" }) : undefined;
  const onAdded = (itemId: string): void => {
    setOpen(null);
    choose(itemId);
  };
  return (
    <>
      {all.items.length === 0 ? (
        <>
          <FoundHead wedding={wedding} onAdd={add} isFirst />
          <NothingYet />
        </>
      ) : (
        <>
          <FoundHead wedding={wedding} title={openTitle(waiting.length)} onAdd={add} />
          <FoundList {...{ ...props, item, panel }} onChoose={choose} onOpen={setOpen} />
        </>
      )}
      <LostSheets {...{ ...props, open, onAdded }} onClose={() => setOpen(null)} />
    </>
  );
}

function FoundOf({ wedding, may }: Omit<AllProps, "all">) {
  const { data, isError, error, refetch } = useLostProperty(wedding.id);
  if (data) return <AllFound {...{ wedding, may }} all={data} />;
  return (
    <>
      <FoundHead wedding={wedding} />
      {isError ? (
        <SectionError title="What was found" error={error} onRetry={() => void refetch()} />
      ) : (
        <LostLoading />
      )}
    </>
  );
}

/**
 * TW-45, what was found at a wedding (ALostFound, D-425): what is still to be given back and what became of the rest, and
 * beside them the one that was pressed with its photo and where it is kept. A wedding is closed once nothing waits here
 * (AC-15.2).
 *
 *   <LostPropertyPage wedding={wedding} />
 */
export function LostPropertyPage({ wedding }: LostPropertyPageProps) {
  const may = useLostPropertyPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (may.canOpen) return <FoundOf wedding={wedding} may={may} />;
  return (
    <>
      <FoundHead wedding={wedding} />
      {isKnown ? (
        <EmptyState icon="lock" title="Lost and found isn’t part of your role" />
      ) : (
        <LostLoading />
      )}
    </>
  );
}
