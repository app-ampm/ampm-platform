import type { FinalAccount } from "@ampm/core";

import type { AskWords } from "@/features/wedding-payments/ask-why-sheet";

import type { AccountPermissions } from "./use-closing-permissions";

/* What can be done about a wedding's final account next, and what is asked before it (§7, D-426). No fetching. */

export type AccountStep = "prepare" | "again" | "approve" | "back";

export interface AccountSteps {
  /** The panel's gold button; null while there is nothing for this person to do. */
  readonly main: Exclude<AccountStep, "back"> | null;
  readonly canGoBack: boolean;
  /** Why there is no button, or who is next. */
  readonly note: string | null;
}

interface Reader {
  readonly may: AccountPermissions;
  readonly myId: string | null;
  /** The wedding is over and being closed. */
  readonly isClosing: boolean;
}

export const isWhole = ({ missing }: Pick<FinalAccount, "missing">): boolean =>
  missing.milestones.length === 0 && missing.bills.length === 0;

function whoApproves({ prepared, needsSecondPerson }: FinalAccount, { may, myId }: Reader) {
  if (!may.canApprove) return "Finance or a Super Admin approves it.";
  if (needsSecondPerson && prepared?.by.id === myId) {
    return "You prepared it, so somebody else in Finance or a Super Admin approves it.";
  }
  return null;
}

/**
 * What this person can do about the account now.
 *
 * @example
 * accountSteps(account, { may, myId, isClosing: true }).main; // "approve"
 */
export function accountSteps(account: FinalAccount, reader: Reader): AccountSteps {
  const { may, isClosing } = reader;
  const { status, hasMoved } = account;
  if (status === "draft") {
    if (!isClosing)
      return { main: null, canGoBack: false, note: "It is prepared once the wedding is over." };
    const isReady = may.canPrepare && isWhole(account);
    return { main: isReady ? "prepare" : null, canGoBack: false, note: null };
  }
  const canGoBack = status === "approved" ? may.canTakeBack : may.canSendBack;
  if (hasMoved) {
    const isReady = isClosing && may.canPrepare && isWhole(account);
    return { main: isReady ? "again" : null, canGoBack, note: null };
  }
  if (status === "approved") return { main: null, canGoBack, note: null };
  const note = whoApproves(account, reader);
  return { main: note === null ? "approve" : null, canGoBack, note };
}

export const STEP_LABEL: Readonly<Record<Exclude<AccountStep, "back">, string>> = {
  prepare: "Prepare the final account",
  again: "Prepare it again",
  approve: "Approve it",
};

/** What is asked before a step, and said after it. */
export function stepWords(
  step: AccountStep,
  { status, needsSecondPerson }: Pick<FinalAccount, "status" | "needsSecondPerson">,
): AskWords {
  if (step === "approve") {
    return {
      title: "Approve this account?",
      description:
        "What the wedding came to is settled. Its family can open a closing statement with their invoices and what they paid, and nothing of what AMPM paid.",
      confirm: "Approve it",
      done: "The final account is approved",
    };
  }
  if (step === "back") return backWords(status);
  const next = needsSecondPerson ? "somebody else approves it" : "it waits for a yes";
  return {
    title: step === "again" ? "Prepare it again?" : "Prepare the final account?",
    description: `It keeps the figures as they are now. Finance and the Super Admins are told, and ${next}.`,
    confirm: "Prepare it",
    done: "The final account waits for a yes",
  };
}

const backWords = (status: FinalAccount["status"]): AskWords =>
  status === "approved"
    ? {
        title: "Take the approval back?",
        description:
          "The family can’t open their closing statement until the account is approved again. Whoever prepared it is told.",
        confirm: "Take it back",
        done: "The final account is open again",
        why: "What has to change?",
      }
    : {
        title: "Send it back?",
        description: "Whoever prepared it is told, and prepares it again once that is put right.",
        confirm: "Send it back",
        done: "The final account went back",
        why: "What has to change?",
      };
