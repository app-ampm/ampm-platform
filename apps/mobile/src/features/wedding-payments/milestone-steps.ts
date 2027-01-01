import type { MilestoneStep } from "@ampm/api-client";
import { isPaymentLate, type PaymentEntry, type PaymentMilestone } from "@ampm/core";

import { priceText } from "@/features/wedding-budget/budget.format";

import type { AskWords } from "./ask-why-sheet";
import { wasToldToday } from "./payments.format";
import type { PaymentPermissions } from "./use-payment-permissions";

/* What can be done about one part a client pays in, as it stands (permission-matrix §7, D-325), and what is asked first. */

/** What can be done with a part besides changing it, and with its invoice. */
export type MilestoneAsk = MilestoneStep["step"] | "send" | "cancel";

/** What the person may do with one part now; the server decides again. */
export interface MilestoneRights {
  readonly canEdit: boolean;
  readonly canWriteInvoice: boolean;
  readonly canEditInvoice: boolean;
  readonly canAttach: boolean;
  readonly canReceive: boolean;
  /** Give some of a payment back, or take off one written by mistake. */
  readonly canCorrect: boolean;
  readonly asks: readonly MilestoneAsk[];
}

function openAsks(
  milestone: PaymentMilestone,
  { canRemove }: { readonly canRemove: boolean },
  now: Date,
): MilestoneAsk[] {
  const { status, invoice, payments, dueDate } = milestone;
  if (status === "waived") return ["restore"];
  const isUntouched = invoice === null && payments.length === 0;
  const isAskable = status === "invoiced" && dueDate !== null && !wasToldToday(milestone, now);
  const isCancellable = invoice?.status === "draft" || invoice?.status === "issued";
  const open: readonly (MilestoneAsk | false)[] = [
    invoice?.status === "draft" && invoice.file !== null && "send",
    isAskable && "remind",
    isCancellable && "cancel",
    status !== "paid" && "waive",
    isUntouched && canRemove && "remove",
  ];
  return open.filter((ask) => ask !== false);
}

/**
 * What this person may do with one part.
 *
 * @example
 * milestoneRights(milestone, client, new Date()).asks; // ["remind", "cancel", "waive"]
 */
export function milestoneRights(
  milestone: PaymentMilestone,
  { canChange, canRemove }: PaymentPermissions["client"],
  now: Date,
): MilestoneRights {
  const { status, amount, invoice } = milestone;
  const isOpen = canChange && status !== "waived";
  return {
    canEdit: isOpen,
    canWriteInvoice: isOpen && invoice === null,
    canEditInvoice: canChange && invoice !== null,
    canAttach: canChange && invoice !== null,
    canReceive: isOpen && amount !== null,
    canCorrect: canChange,
    asks: canChange ? openAsks(milestone, { canRemove }, now) : [],
  };
}

/** What letting a part go does to its invoice, and to what was paid. */
function waiveWords({ invoice, received }: PaymentMilestone): string {
  const isUnpaid = invoice?.status === "draft" || invoice?.status === "issued";
  const ofInvoice = isUnpaid ? " Its invoice is cancelled with it." : "";
  const ofMoney = received.minor > 0 ? ` The ${priceText(received)} that has come stays.` : "";
  const ofFamily = invoice?.sentAt ? " AMPM doesn’t tell the family by itself, so tell them." : "";
  return `Nothing more is owed on it.${ofMoney}${ofInvoice}${ofFamily}`;
}

function cancelWords({ invoice }: PaymentMilestone): AskWords {
  const ofFamily = invoice?.sentAt
    ? " It leaves the family’s page. AMPM doesn’t tell them by itself, so tell them, and cancel it in the accounts software too."
    : " The family never saw it.";
  return {
    title: "Cancel this invoice?",
    description: `It stays here as the record, and you can write another for this milestone.${ofFamily}`,
    confirm: "Cancel the invoice",
    done: "The invoice is cancelled",
    isDestructive: true,
    why: "Why it’s cancelled",
  };
}

/** What an invoice asks the family for, beside what of it has come before it. */
function asksWords({ invoice, received }: PaymentMilestone): string {
  const amount = invoice ? priceText(invoice.amount) : "it";
  if (!invoice || received.minor <= 0) return `It asks for ${amount}.`;
  if (received.minor >= invoice.amount.minor) {
    return "All of it has come, so they’re asked for nothing.";
  }
  return `It asks for ${amount}, and ${priceText(received)} of that has come.`;
}

const sendWords = (milestone: PaymentMilestone): AskWords => ({
  title: `Send invoice ${milestone.invoice?.number ?? ""}?`,
  description: `The family is told at once, and can open it. ${asksWords(milestone)} What’s printed on it can’t be changed after this.`,
  confirm: "Send it",
  done: "The family has the invoice",
});

/** Before one the family says it has paid: a reminder tells them that AMPM hasn’t found it. */
const checkFirst = ({ saidPaid }: PaymentMilestone): string =>
  saidPaid ? "They say it’s paid, so look for it in the bank first. " : "";

const remindWords = (milestone: PaymentMilestone, now: Date): AskWords => ({
  title: "Remind the family?",
  description: `${checkFirst(milestone)}${
    isPaymentLate(milestone, now)
      ? "They read that this payment is late, and to tell AMPM if they’ve paid it."
      : "They read that this payment is due soon."
  }`,
  confirm: "Remind them",
  done: "The family is reminded",
});

/** What is asked before each step, and said after it. */
export function askWords(ask: MilestoneAsk, milestone: PaymentMilestone, now: Date): AskWords {
  const { name } = milestone;
  switch (ask) {
    case "send":
      return sendWords(milestone);
    case "remind":
      return remindWords(milestone, now);
    case "cancel":
      return cancelWords(milestone);
    case "waive":
      return {
        title: "Let this milestone go?",
        description: waiveWords(milestone),
        confirm: "Let it go",
        done: `${name} is let go`,
        isDestructive: true,
        why: "Why AMPM lets it go",
      };
    case "restore":
      return {
        title: "Take it up again?",
        description: "It’s owed again from now on.",
        confirm: "Take it up again",
        done: `${name} is back`,
      };
    case "remove":
      return {
        title: "Take this milestone off?",
        description: "For one added by mistake. It leaves the family’s page too.",
        confirm: "Take it off",
        done: `${name} is taken off`,
        isDestructive: true,
      };
  }
}

/** What is asked before a payment, or what was given back of one, is taken off. */
export const takeOffWords = (
  { amount }: Pick<PaymentEntry, "amount">,
  amountText: (amount: PaymentEntry["amount"]) => string = priceText,
): AskWords => ({
  title: `Take off ${amountText(amount)}?`,
  description:
    "For one written down by mistake. What’s owed goes back to what it was. No money moves.",
  confirm: "Take it off",
  done: "It’s taken off",
  isDestructive: true,
});
