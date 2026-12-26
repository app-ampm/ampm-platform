import { addDays, formatDay, indiaDay, type WeddingArchiving } from "@ampm/core";
import type { ArchivingStep } from "@ampm/api-client";

import type { AskWords } from "@/features/wedding-payments/ask-why-sheet";

/* What the closing page says of a closed wedding once its family has read it to the end (TW-45, D-429). Pure words. */

export type ArchivingVerb = ArchivingStep["step"];

type Done = NonNullable<WeddingArchiving["archived"]>;

const dayOf = ({ at }: Done): string => formatDay(indiaDay(new Date(at)));

/** Who did it and when: "by Asha Admin on 2 Apr 2027". */
const byWhom = (done: Done): string => `${done.by ? `by ${done.by} ` : ""}on ${dayOf(done)}`;

/**
 * Until when the family reads it, or since when it doesn't, and where archiving it stands.
 *
 * @example
 * archivingLines(archiving, "2027-05-20"); // ["Its family read it until 14 May 2027, and no longer opens it."]
 */
export function archivingLines(archiving: WeddingArchiving): string[] {
  const { readUntil, isReading, archived, asked, refused, again } = archiving;
  const day = readUntil ? formatDay(readUntil) : "";
  const reading = isReading
    ? `Its family reads all of it until ${day}. It can be archived after that.`
    : `Its family read it until ${day}, and no longer opens it.`;
  return [
    archived ? `Archived ${byWhom(archived)}. The team still reads all of it.` : reading,
    asked && `${asked.by ?? "One of the team"} asked to archive it on ${dayOf(asked)}.`,
    refused && `Not yet, said ${byWhom(refused).replace(/^by /, "")}: ${refused.reason}`,
    again && isReading && `The family was let in again ${byWhom(again)}: ${again.reason}`,
  ].flatMap((line) => line || []);
}

export interface ArchivingRights {
  readonly canAsk: boolean;
  /** Archive it, say not yet, or let the family read it again: a Super Admin's. */
  readonly canDecide: boolean;
}

/** The buttons, what comes next first. */
export function archivingSteps(
  { isReading, readUntil, archived, asked, againDays }: WeddingArchiving,
  { canAsk, canDecide }: ArchivingRights,
  today: string,
): ArchivingVerb[] {
  const isLonger = readUntil === null || addDays(today, againDays) > readUntil;
  const again = canDecide && (archived || isLonger) ? (["read-again"] as const) : [];
  if (archived || isReading) return [...again];
  if (canDecide) return ["approve", ...(asked ? (["refuse"] as const) : []), ...again];
  return canAsk && !asked ? ["ask"] : [];
}

export const STEP_NAMES: Readonly<Record<ArchivingVerb, string>> = {
  ask: "Ask to archive it",
  approve: "Archive it",
  refuse: "Not yet",
  "read-again": "Let the family read it again",
};

/** What is asked before each of them, and said after it. */
export function stepWords(step: ArchivingVerb, againDays: number, today: string): AskWords {
  switch (step) {
    case "ask":
      return {
        title: "Ask to archive this wedding?",
        description: "A Super Admin says yes, or not yet and why. Nothing is deleted.",
        confirm: "Ask",
        done: "The Super Admins are asked",
      };
    case "approve":
      return {
        title: "Archive this wedding?",
        description:
          "Its family is taken off it. The team still reads all of it, and nothing is deleted. You can let the family read it again.",
        confirm: "Archive it",
        done: "The wedding is archived",
      };
    case "refuse":
      return {
        title: "Not yet?",
        description: "Whoever asked reads why, and can ask again.",
        confirm: "Say not yet",
        done: "They are told why",
        why: "Why not yet",
        maxLength: 255,
      };
    case "read-again":
      return {
        title: "Let the family read it again?",
        description: `They can read and download everything until ${formatDay(addDays(today, againDays))}, and change nothing. They are told.`,
        confirm: "Let them read it",
        done: "The family can read it again",
        why: "Why they read it again",
        maxLength: 255,
      };
  }
}
