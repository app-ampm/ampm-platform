import { AmountInput, FormDateInput } from "./consultancy-admin.form-widgets";
import { isIsoDate, isoDateTimeFromDate, moneyFromRupees } from "./consultancy-admin.form";

/** A booking step's due date and amount as its form holds them; either may be empty. */
export interface MilestoneTermsDraft {
  readonly due: string;
  readonly amount: string;
}

/** What the API is sent for them, or null while one is typed but not finished. */
export function milestoneTerms({ due, amount }: MilestoneTermsDraft) {
  const day = due.trim();
  const money = amount.trim() ? moneyFromRupees(amount.trim()) : null;
  if (day && !isIsoDate(day)) return null;
  if (amount.trim() && money === null) return null;
  return { dueAt: day ? isoDateTimeFromDate(day) : null, amount: money };
}

/** The due date and the amount, both optional. */
export function MilestoneTermsFields({
  draft,
  set,
}: {
  readonly draft: MilestoneTermsDraft;
  readonly set: (patch: Partial<MilestoneTermsDraft>) => void;
}) {
  return (
    <>
      <FormDateInput
        label="Due date"
        field="due date"
        testID="milestone-due"
        value={draft.due}
        onChange={(due) => set({ due })}
        helpText="Optional"
      />
      <AmountInput
        label="Amount"
        field="amount"
        testID="milestone-amount"
        value={draft.amount}
        onChangeText={(amount) => set({ amount })}
        placeholder="e.g. 250000"
        helpText="Optional"
      />
    </>
  );
}
