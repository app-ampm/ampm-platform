import { useMoveFinalAccount } from "@ampm/api-client";
import { FINAL_ACCOUNT_REASON_MAX, type FinalAccount, type FinalAccountStatus } from "@ampm/core";

import { AskWhySheet } from "@/features/wedding-payments/ask-why-sheet";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { stepWords, type AccountStep } from "./account-steps";

const TO: Readonly<Record<AccountStep, FinalAccountStatus>> = {
  prepare: "reconciled",
  again: "reconciled",
  approve: "approved",
  back: "draft",
};

export interface AccountSheetProps {
  readonly projectId: string;
  readonly account: FinalAccount;
  /** Null while the sheet is closed. */
  readonly step: AccountStep | null;
  readonly onClose: () => void;
}

/** Asks before the account is prepared, approved or sent back, with why where it goes back. */
export function AccountSheet({ projectId, account, step, onClose }: AccountSheetProps) {
  const move = useMoveFinalAccount(projectId);
  const change = useSheetChange(onClose);
  const words = step && stepWords(step, account);
  const submit = (reason: string): void => {
    if (!step || !words) return;
    const sent = { status: TO[step], version: account.version, ...(step === "back" && { reason }) };
    change(move, sent, () => ({ title: words.done, tone: "success" }));
  };
  return (
    <AskWhySheet
      words={words && { ...words, maxLength: FINAL_ACCOUNT_REASON_MAX }}
      onClose={onClose}
      isPending={move.isPending}
      onConfirm={submit}
      testID="account-step"
    />
  );
}
