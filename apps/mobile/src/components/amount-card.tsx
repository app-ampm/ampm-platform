import { clientAmount, type Money } from "@ampm/core";
import { Card, cn, MoneyText, ProgressBar, Text } from "@ampm/ui";

/** How wide a card in a row of figures is: several across on a computer, one under another on a phone. */
export const FIGURE_CARD = "w-full md:w-auto md:min-w-56 md:flex-1";

/** An amount's size in such a row: beside the others it leaves room for "₹1,18,50,000" on one line. */
export const FIGURE_SIZE = "md:text-2xl";

export interface AmountCardProps {
  readonly label: string;
  /** An amount a client may read; AMPM's own goes in an `InternalPanel`. */
  readonly amount: Money;
  readonly note?: string | undefined;
  /** How much of the whole it is, from 0 to 1, and what that whole is. */
  readonly share?: { readonly value: number; readonly of: string } | undefined;
  /** Whether the note is about something late. */
  readonly isLate?: boolean | undefined;
  readonly testID: string;
}

/**
 * One amount in a row of figures (Admin-Budget, Admin-Payments): what it is, how much, and a word beside it.
 *
 *   <AmountCard label="Approved" amount={sum.approved} share={{ value: 0.4, of: "what is planned" }} testID="…" />
 */
export function AmountCard({ label, amount, note, share, isLate, testID }: AmountCardProps) {
  return (
    <Card
      tone="night"
      className={cn(FIGURE_CARD, "gap-1.5 rounded-xl md:rounded-3xl")}
      testID={testID}
    >
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <MoneyText amount={clientAmount(amount.minor)} variant="title" className={FIGURE_SIZE} />
      {share ? (
        <ProgressBar value={share.value} label={`${label}, of ${share.of}`} className="mt-1.5" />
      ) : null}
      {note ? (
        <Text tone={isLate ? "alert" : "muted"} className="text-md">
          {note}
        </Text>
      ) : null}
    </Card>
  );
}
