import { z } from "zod";

/*
 * The bank account a wedding's family pays AMPM into (`finance.bank_details`, CP-25, D-326). AMPM fills it in
 * itself: the repository carries none, and until all four parts are there the family is told that AMPM sends them.
 */

/** Four letters for the bank, a zero, and six for the branch: "HDFC0001234". */
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT_NUMBER = /^\d{9,18}$/;

const name = z.string().trim().min(1).max(120).nullable().default(null);
/** Typed as it is printed, with spaces or dashes between the groups. */
const code = (pattern: RegExp) =>
  z
    .string()
    .transform((typed) => typed.replace(/[\s-]/g, "").toUpperCase())
    .pipe(z.string().regex(pattern))
    .nullable()
    .default(null);

const PARTS = ["accountName", "bankName", "accountNumber", "ifsc"] as const;

/**
 * AMPM's account, all four parts or none of them.
 *
 * @example
 * bankDetailsPolicy.parse({}).accountNumber; // null: nobody has filled it in
 */
export const bankDetailsPolicy = z
  .object({
    accountName: name,
    bankName: name,
    accountNumber: code(ACCOUNT_NUMBER),
    ifsc: code(IFSC),
  })
  .superRefine((details, ctx) => {
    const missing = PARTS.filter((part) => details[part] === null);
    if (missing.length === PARTS.length) return;
    for (const part of missing) {
      ctx.addIssue({ code: "custom", path: [part], message: "Fill in all four, or none of them" });
    }
  });
export type BankDetailsPolicy = z.infer<typeof bankDetailsPolicy>;

/** The account as a family reads it, beside an invoice they are asked to pay. */
export const payTo = z
  .object({
    accountName: z.string(),
    bankName: z.string(),
    accountNumber: z.string(),
    ifsc: z.string(),
  })
  .strict();
export type PayTo = z.infer<typeof payTo>;

/**
 * What a family is told of AMPM's account; null until AMPM has filled it in.
 *
 * @example
 * payToOf(await config.get("finance.bank_details")); // { accountName: "AMPM", … } or null
 */
export function payToOf({
  accountName,
  bankName,
  accountNumber,
  ifsc,
}: BankDetailsPolicy): PayTo | null {
  if (!accountName || !bankName || !accountNumber || !ifsc) return null;
  return { accountName, bankName, accountNumber, ifsc };
}
