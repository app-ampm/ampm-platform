import { View } from "react-native";

import { useMoveLostItem } from "@ampm/api-client";
import {
  formatNearDay,
  isLostItemOpen,
  type DayFunction,
  type LostItem,
  type LostItemStatus,
} from "@ampm/core";
import { Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { DayButton } from "@/features/wedding-day/day-button";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { LostItemPhotos } from "./lost-item-photos";
import { ownerWords, placeWords, settledOn, settledWords } from "./lost-property.format";
import type { OwnerAsk } from "./settle-sheets";

/** What its buttons open. */
export type ItemAsk = OwnerAsk | "disposed" | "change";

export interface LostItemPanelProps {
  readonly projectId: string;
  readonly functions: readonly DayFunction[];
  readonly item: LostItem;
  readonly canChange: boolean;
  readonly onAsk: (ask: ItemAsk) => void;
  readonly onLook: (photoId: string) => void;
}

function factsOf({ item, functions }: LostItemPanelProps): readonly FactRow[] {
  const { owner, status, keptAt, by } = item;
  return [
    {
      ...{ key: "found", label: "Found", value: placeWords(item, functions) },
      detail: formatNearDay(item.foundOn, new Date()),
    },
    ...(by === null ? [] : [{ key: "by", label: "Written down by", value: by }]),
    { key: "kept", label: "Kept", value: keptAt },
    ...(status === "claimed" && owner
      ? [{ key: "owner", label: "Kept for", value: ownerWords(owner) }]
      : []),
    ...(isLostItemOpen(item)
      ? []
      : [
          {
            ...{ key: "settled", label: "What became of it", value: settledWords(item) },
            detail: settledOn(item) ?? undefined,
          },
        ]),
  ];
}

/** Back to where it stood, for what was pressed by mistake, in the words of its button. */
const BACK: Readonly<
  Record<LostItemStatus, { readonly to: LostItemStatus; readonly label: string } | null>
> = {
  logged: null,
  claimed: { to: "logged", label: "It isn’t theirs after all" },
  returned: { to: "claimed", label: "Not given back after all" },
  disposed: { to: "logged", label: "It is still here after all" },
};

const stay = (): void => undefined;

function TakeBack({ projectId, item }: LostItemPanelProps) {
  const move = useMoveLostItem(projectId);
  const change = useSheetChange(stay);
  const back = BACK[item.status];
  if (back === null) return null;
  const press = (): void => {
    if (move.isPending) return;
    const { id: itemId, version } = item;
    const said = { title: "It is put back", tone: "success" } as const;
    change(move, { itemId, move: { version, status: back.to } }, () => said);
  };
  return (
    <DayButton
      variant="link"
      atDesk="sm"
      loading={move.isPending}
      onPress={press}
      testID="lost-back"
    >
      {back.label}
    </DayButton>
  );
}

/** Its owner has it, or is known: what most of them wait for. */
const Settle = ({ item: { status }, onAsk }: LostItemPanelProps) => (
  <Stack gap={3}>
    <DayButton fullWidth atDesk="lg" onPress={() => onAsk("returned")} testID="lost-give-back">
      Give it back
    </DayButton>
    {status === "logged" ? (
      <DayButton fullWidth variant="secondary" onPress={() => onAsk("claimed")} testID="lost-claim">
        Somebody says it’s theirs
      </DayButton>
    ) : null}
  </Stack>
);

/** What is rarer: that it went elsewhere, to put right what it says, and to take back what was pressed. */
function Rarer(props: LostItemPanelProps) {
  const { item, onAsk } = props;
  return (
    <View className="flex-row flex-wrap gap-x-5">
      {item.status === "logged" ? (
        <DayButton
          variant="link"
          atDesk="sm"
          onPress={() => onAsk("disposed")}
          testID="lost-elsewhere"
        >
          It went elsewhere
        </DayButton>
      ) : null}
      <DayButton variant="link" atDesk="sm" onPress={() => onAsk("change")} testID="lost-change">
        Change what it says
      </DayButton>
      <TakeBack {...props} />
    </View>
  );
}

/**
 * One thing that was found (ALostFound, D-425): what it looks like, where and when it was found, where it is now, and what
 * is done with it next.
 *
 *   <LostItemPanel {...{ projectId, functions, item, canChange }} onAsk={ask} onLook={look} />
 */
export function LostItemPanel(props: LostItemPanelProps) {
  const { projectId, item, canChange, onLook } = props;
  return (
    <Panel title={item.what} className="gap-4.5" testID="lost-item">
      <LostItemPhotos key={item.id} {...{ projectId, item, canChange, onLook }} />
      <FactRows items={factsOf(props)} isNarrow />
      {canChange && isLostItemOpen(item) ? <Settle {...props} /> : null}
      {canChange ? <Rarer {...props} /> : null}
    </Panel>
  );
}
