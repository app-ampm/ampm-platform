import type { Href } from "expo-router";

import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useBackTo } from "@/navigation/use-back-to";

import {
  versionMoveWords,
  type MovedRecord,
  type RecordNoun,
  type VersionMove,
} from "./version-moves";
import type { SheetWrite } from "./picture-writes";
import type { TeamVersion } from "./version.format";

export interface VersionMoveSheetProps {
  readonly record: MovedRecord;
  readonly noun: RecordNoun;
  /** The version that is looked at. */
  readonly version: Pick<TeamVersion, "versionNumber"> | null;
  /** The move asked about; null while the sheet is closed. */
  readonly move: VersionMove | null;
  /** Each move's own route. */
  readonly writes: Readonly<Record<VersionMove, SheetWrite<unknown, void>>>;
  /** Where a page goes whose record is deleted. */
  readonly home: Href;
  readonly onClose: () => void;
}

/** Sends the move, one at a time; a record that is deleted closes its page. */
function useMove({ writes, home, onClose }: VersionMoveSheetProps) {
  const leave = useBackTo(home);
  const change = useSheetChange(onClose);
  const isPending = Object.values(writes).some((write) => write.isPending);
  const submit = (move: VersionMove, done: string): void => {
    if (isPending) return;
    change(writes[move], undefined, () => {
      if (move === "delete") leave();
      return { title: done, tone: "success" };
    });
  };
  return { submit, isPending };
}

/**
 * Asks before a version is taken back or deleted, or what it is of is put away or deleted (D-336, D-338).
 *
 *   <VersionMoveSheet {...{ record: design, noun: DESIGN_NOUN, version, move, writes, home }} onClose={close} />
 */
export function VersionMoveSheet(props: VersionMoveSheetProps) {
  const { record, noun, version, move, onClose } = props;
  const { submit, isPending } = useMove(props);
  const words = useLast(move ? versionMoveWords(move, { record, noun, version }) : null);
  return (
    <ConfirmSheet
      open={move !== null}
      onClose={onClose}
      title={words?.title ?? ""}
      description={words?.description ?? ""}
      confirmLabel={words?.confirm ?? ""}
      cancelLabel="Not now"
      destructive={words?.isDestructive}
      loading={isPending}
      onConfirm={() => {
        if (move && words) submit(move, words.done);
      }}
      testID="version-move"
    />
  );
}
