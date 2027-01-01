/**
 * Money with its audience in the type. A client-facing amount and an internal amount (cost, margin,
 * vendor price) can never be mixed up by accident: `MoneyText` and every client serialiser accept
 * `ClientAmount` only, and nothing turns an `InternalAmount` into one except an explicit decision in
 * the pricing module (data-model §0, A-4). Amounts are integers in the currency's minor unit (paise).
 */
const audience: unique symbol = Symbol("audience");

export type Currency = "INR";

interface Amount<A extends "client" | "internal"> {
  readonly [audience]: A;
  readonly minor: number;
  readonly currency: Currency;
}

/** An amount the client may see. */
export type ClientAmount = Amount<"client">;
/** An amount that stays inside AMPM. */
export type InternalAmount = Amount<"internal">;

function amount<A extends "client" | "internal">(
  kind: A,
  minor: number,
  currency: Currency,
): Amount<A> {
  if (!Number.isInteger(minor))
    throw new RangeError(`money: ${minor} is not a whole number of minor units`);
  return { [audience]: kind, minor, currency } as Amount<A>;
}

export function clientAmount(minor: number, currency: Currency = "INR"): ClientAmount {
  return amount("client", minor, currency);
}

export function internalAmount(minor: number, currency: Currency = "INR"): InternalAmount {
  return amount("internal", minor, currency);
}

/** Indian grouping and the rupee sign: ₹12,34,567 or ₹1,234.50; paise shown only when present. */
export function formatAmount(value: ClientAmount | InternalAmount, locale = "en-IN"): string {
  const whole = value.minor % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: value.currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value.minor / 100);
}

/** The steps a short amount is counted in, largest first: crore, lakh and thousand, in rupees. */
const SHORT_STEPS = [
  { rupees: 1_00_00_000, suffix: " Cr" },
  { rupees: 1_00_000, suffix: " L" },
  { rupees: 1_000, suffix: "K" },
] as const;

/** Below this a figure is as short in full: "₹3,200–3,800", not "₹3.2–3.8K". */
const SHORT_FROM_RUPEES = 10_000;

/** An amount's digits and its step: 24,000 is "24" and "K"; 1,25,000 is "1.3" and " L". */
function shortParts(
  value: ClientAmount,
  isStepped: boolean,
): { readonly digits: string; readonly suffix: string } {
  const rupees = value.minor / 100;
  const step = isStepped ? SHORT_STEPS.find((candidate) => rupees >= candidate.rupees) : undefined;
  const digits = new Intl.NumberFormat("en-IN", { maximumFractionDigits: step ? 1 : 0 });
  return { digits: digits.format(rupees / (step?.rupees ?? 1)), suffix: step?.suffix ?? "" };
}

/**
 * A client amount or range short enough for a narrow bar or a column: "₹18–24K", "₹80K–1.2 L". It is
 * rounded to one decimal, so the full figure (`formatAmount`) must be on the same page or spoken.
 *
 *   formatShortAmount(clientAmount(1800000), clientAmount(2400000)) // "₹18–24K"
 */
export function formatShortAmount(amount: ClientAmount, amountMax?: ClientAmount | null): string {
  const isStepped = (amountMax ?? amount).minor / 100 >= SHORT_FROM_RUPEES;
  const low = shortParts(amount, isStepped);
  if (!amountMax || amountMax.minor === amount.minor) return `₹${low.digits}${low.suffix}`;
  const high = shortParts(amountMax, isStepped);
  const lowSuffix = low.suffix === high.suffix ? "" : low.suffix;
  return `₹${low.digits}${lowSuffix}–${high.digits}${high.suffix}`;
}

/** The words of the two large steps, for a headline that is read as a sentence. */
const LONG_STEPS = [
  { rupees: 1_00_00_000, word: " crore" },
  { rupees: 1_00_000, word: " lakh" },
] as const;

function longParts(value: ClientAmount): { readonly digits: string; readonly word: string } {
  const rupees = value.minor / 100;
  const step = LONG_STEPS.find((candidate) => rupees >= candidate.rupees);
  if (!step) return { digits: formatAmount(value).replace("₹", ""), word: "" };
  const digits = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  return { digits: digits.format(rupees / step.rupees), word: step.word };
}

/**
 * A client amount or range as it is said: "₹1.34 crore", "₹65–80 lakh", and in full below a lakh. It is rounded to two
 * decimals, so the full figure (`formatAmount`) must be on the same page or spoken.
 *
 *   formatLongAmount(clientAmount(1_34_00_000_00)) // "₹1.34 crore"
 */
export function formatLongAmount(value: ClientAmount, valueMax?: ClientAmount | null): string {
  const low = longParts(value);
  if (!valueMax || valueMax.minor === value.minor) return `₹${low.digits}${low.word}`;
  const high = longParts(valueMax);
  const lowWord = low.word === high.word ? "" : low.word;
  return `₹${low.digits}${lowWord}–${high.digits}${high.word}`;
}
