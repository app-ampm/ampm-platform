import { cn, textStyles } from "@ampm/ui/styles";

export interface PriceProps {
  /** An amount as `formatAmount` writes it, symbol first. */
  readonly amount: string;
  /** What the amount buys, on the same line ("for one month"). */
  readonly term?: string | null | undefined;
}

/**
 * A price at headline size: Rozha One, with the currency's symbol in Manrope and a step smaller, because
 * Rozha One has no rupee sign of its own.
 *
 *   <Price amount={planPriceText(plan)} term="for one month" />
 */
export function Price({ amount, term }: PriceProps) {
  const digitsAt = Math.max(amount.search(/\d/), 0);
  return (
    <p className={cn(textStyles({ variant: "title", tone: "accent" }), "text-2xl md:text-4xl")}>
      <span className="font-sans-bold text-xl web:font-bold md:text-3xl">
        {amount.slice(0, digitsAt)}
      </span>
      {amount.slice(digitsAt)}
      {term ? ` ${term}` : null}
    </p>
  );
}
