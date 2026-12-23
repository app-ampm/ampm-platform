import {
  useDeleteDesign,
  useDeleteDesignVersion,
  useMoveDesign,
  useWithdrawDesignVersion,
} from "@ampm/api-client";
import type { DesignDetail, DesignVersion } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingDesignsHref } from "@/features/weddings/weddings.format";
import { useBackTo } from "@/navigation/use-back-to";

import { designMoveWords, type DesignMove } from "./design-moves";

export interface DesignMoveSheetProps {
  readonly projectId: string;
  readonly design: DesignDetail;
  readonly version: DesignVersion | null;
  /** The move asked about; null while the sheet is closed. */
  readonly move: DesignMove | null;
  readonly onClose: () => void;
}

/** Each move's own route; a design that is deleted closes its page. */
function useMove({ projectId, design, version, onClose }: DesignMoveSheetProps) {
  const of = { projectId, designId: design.id };
  const ofVersion = { ...of, versionId: version?.id ?? "" };
  const leave = useBackTo(weddingDesignsHref(projectId));
  const change = useSheetChange(onClose);
  const takeBack = useWithdrawDesignVersion(ofVersion);
  const deleteVersion = useDeleteDesignVersion(ofVersion);
  const deleteDesign = useDeleteDesign(of);
  const place = useMoveDesign(of);
  const isPending = [takeBack, deleteVersion, deleteDesign, place].some((each) => each.isPending);
  const submit = (move: DesignMove, done: string): void => {
    if (isPending) return;
    const said = { title: done, tone: "success" } as const;
    if (move === "take-back") return change(takeBack, undefined, () => said);
    if (move === "delete-version") return change(deleteVersion, undefined, () => said);
    if (move === "put-away") return change(place, "archive", () => said);
    change(deleteDesign, undefined, () => {
      leave();
      return said;
    });
  };
  return { submit, isPending };
}

/** Asks before a version is taken back or deleted, or its design is put away or deleted. */
export function DesignMoveSheet(props: DesignMoveSheetProps) {
  const { design, version, move, onClose } = props;
  const { submit, isPending } = useMove(props);
  const words = useLast(move ? designMoveWords(move, { design, version }) : null);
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
      testID="design-move"
    />
  );
}
