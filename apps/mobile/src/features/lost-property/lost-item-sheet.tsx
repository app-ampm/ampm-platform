import { useMoveLostItem } from "@ampm/api-client";
import { formatDay, type DayFunction, type LostItem, type LostItemStatus } from "@ampm/core";
import { Button, Row, Sheet, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { LostItemPhotos } from "./lost-item-photos";
import { ownerWords, settledOn, settledWords } from "./lost-property.format";
import type { OwnerAsk } from "./settle-sheets";

/** What its sheet leads on to. */
export type ItemAsk = OwnerAsk | "disposed" | "change";

export interface LostItemSheetProps {
  readonly projectId: string;
  readonly functions: readonly DayFunction[];
  /** Null while the sheet is closed. */
  readonly item: LostItem | null;
  readonly canChange: boolean;
  readonly onClose: () => void;
  readonly onAsk: (ask: ItemAsk, item: LostItem) => void;
  readonly onLook: (photoId: string | null) => void;
}

interface OpenProps extends LostItemSheetProps {
  readonly item: LostItem;
}

function factsOf({ item, functions }: OpenProps): readonly FactRow[] {
  const { owner, status, keptAt } = item;
  const at = functions.find(({ id }) => id === item.functionId)?.name;
  return [
    { key: "where", label: "Where it was", value: item.place, detail: at },
    {
      ...{ key: "when", label: "Found on", value: formatDay(item.foundOn) },
      detail: item.by === null ? undefined : `Written down by ${item.by}`,
    },
    { key: "kept", label: "Where it is kept", value: keptAt },
    ...(status === "claimed" && owner
      ? [{ key: "owner", label: "Kept for", value: ownerWords(owner) }]
      : []),
    ...(settledOn(item) === null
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

function TakeBack({ projectId, item, onClose }: OpenProps) {
  const move = useMoveLostItem(projectId);
  const change = useSheetChange(onClose);
  const back = BACK[item.status];
  if (back === null) return null;
  const press = (): void => {
    if (move.isPending) return;
    const { id: itemId, version } = item;
    const said = { title: "It is put back", tone: "success" } as const;
    change(move, { itemId, move: { version, status: back.to } }, () => said);
  };
  return (
    <Button
      variant="link"
      size="sm"
      className="self-center"
      loading={move.isPending}
      onPress={press}
      testID="lost-back"
    >
      {back.label}
    </Button>
  );
}

function Actions(props: OpenProps) {
  const { item, onAsk } = props;
  const isOpen = item.status === "logged" || item.status === "claimed";
  if (!isOpen) return <TakeBack {...props} />;
  return (
    <Stack gap={2}>
      <Button
        fullWidth
        icon="check"
        onPress={() => onAsk("returned", item)}
        testID="lost-give-back"
      >
        Give it back
      </Button>
      {item.status === "logged" ? (
        <Button
          fullWidth
          variant="secondary"
          onPress={() => onAsk("claimed", item)}
          testID="lost-claim"
        >
          Somebody says it’s theirs
        </Button>
      ) : null}
      <TakeBack {...props} />
    </Stack>
  );
}

/** What is rarer: to put right what it says, and that it went elsewhere. */
function Rarer({ item, onAsk }: OpenProps) {
  return (
    <Row gap={4} wrap>
      <Button variant="link" size="sm" onPress={() => onAsk("change", item)} testID="lost-change">
        Change what it says
      </Button>
      {item.status === "logged" ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => onAsk("disposed", item)}
          testID="lost-elsewhere"
        >
          It went elsewhere
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * One thing that was found (TW-45, D-425): what it looks like, where and when it was found, where it is now, and what is
 * done with it next.
 *
 *   <LostItemSheet {...{ projectId, functions, item, canChange }} onClose={close} onAsk={ask} onLook={look} />
 */
export function LostItemSheet(props: LostItemSheetProps) {
  const shown = useLast(props.item);
  if (!shown) return null;
  const { projectId, canChange, onClose, onLook } = props;
  const open = { ...props, item: shown };
  return (
    <Sheet
      open={props.item !== null}
      onClose={onClose}
      title={shown.what}
      footer={canChange ? <Actions {...open} /> : undefined}
      testID="lost-item-sheet"
    >
      <Stack gap={4}>
        <LostItemPhotos {...{ projectId, canChange, onLook }} item={shown} />
        <FactRows items={factsOf(open)} />
        {canChange ? <Rarer {...open} /> : null}
      </Stack>
    </Sheet>
  );
}
