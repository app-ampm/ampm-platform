import type { ClientApproval } from "@ampm/core";

import type { WeddingStop } from "@/features/own-weddings/wedding-stop";

import { dueLabel, othersTurn, versionLine, type OthersTurn } from "./approvals.format";
import type { AnswerChip } from "./decided.format";
import { useReaderId } from "./use-reader-id";

export interface WaitingApprovalProps {
  readonly approval: ClientApproval;
  /** Why nothing can be answered on its wedding just now. */
  readonly stop: WeddingStop | null;
  /** The reader's family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
}

export interface WaitingWords {
  readonly line: string;
  readonly chip: AnswerChip;
  /** All of it as a screen reader says it, once. */
  readonly spoken: string;
  /** Whose answer it waits for, where that isn't the reader's. */
  readonly turn: OthersTurn | null;
  /** Whether the reader can answer it now. */
  readonly isYours: boolean;
}

/**
 * What is said of something that waits: which version it is, and the day to answer by, or whose turn it is when it isn't
 * the reader's.
 *
 *   const { line, chip } = useWaitingWords({ approval, stop, hasMany });
 */
export function useWaitingWords({ approval, stop, hasMany }: WaitingApprovalProps): WaitingWords {
  const readerId = useReaderId();
  const turn = othersTurn(approval, readerId);
  const chip: AnswerChip = stop
    ? { label: stop.chip, tone: "neutral" }
    : turn
      ? { label: turn.chip, tone: "neutral" }
      : { label: dueLabel(approval.answerBy, new Date()), tone: "danger" };
  const version = versionLine(approval);
  const line = hasMany ? `${approval.wedding.name}. ${version}` : version;
  const spoken = [approval.title, line, chip.label].join(", ");
  return { line, chip, spoken, turn, isYours: approval.canDecide && !stop };
}
