import { z } from "zod";

import { normaliseHotelPhone } from "../hotel-phone";
import { isoDateTime, optionalText, storableText } from "./common";

/*
 * The three parts of a vendor few people read (permission-matrix §5.8, AC-08.5, D-328). Each has a permission, a
 * route and a model of its own, so none is ever sent beside the profile, blank or flagged. No client reads any.
 */

/** Why a vendor's phone is refused, in the words the form and the API both use. */
export const VENDOR_PHONE_REFUSAL = "Enter a full phone number, such as +91 98765 43210.";
export const VENDOR_EMAIL_REFUSAL = "Enter an email address, such as name@example.com.";

/** Who AMPM rings at a vendor. RESTRICTED-CONTACT: `vendors.vendor_contacts`. */
export const vendorContact = z
  .object({
    contactName: z.string().nullable(),
    /** E.164. */
    phone: z.string().nullable(),
    email: z.string().nullable(),
  })
  .strict();
export type VendorContact = z.infer<typeof vendorContact>;

/** A landline or a mobile, as a hotel contact's is stored (E.164, India by default). */
const vendorPhone = storableText()
  .max(255)
  .nullable()
  .transform((text, ctx) => {
    if (text === null || text === "") return null;
    const phone = normaliseHotelPhone(text);
    if (phone !== null) return phone;
    ctx.addIssue({ code: "custom", message: VENDOR_PHONE_REFUSAL });
    return z.NEVER;
  });

const vendorEmail = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().toLowerCase().pipe(z.email(VENDOR_EMAIL_REFUSAL).max(255)).nullable(),
);

/** The whole of a vendor's contact, as the form sends it: what is left empty is cleared. */
export const vendorContactRequest = z
  .object({ contactName: optionalText(255), phone: vendorPhone, email: vendorEmail })
  .strict();
export type VendorContactRequest = z.infer<typeof vendorContactRequest>;

/** What the team thinks of a vendor. RESTRICTED-NOTES: `vendors.vendor_internal_rating_notes`. */
export const vendorNotes = z
  .object({
    /** One to five; null while nobody has rated them. */
    internalRating: z.number().int().min(1).max(5).nullable(),
    internalNotes: z.string().nullable(),
  })
  .strict();
export type VendorNotes = z.infer<typeof vendorNotes>;

/** The whole of it, as the form sends it. */
export const vendorNotesRequest = z
  .object({
    internalRating: z.number().int().min(1).max(5).nullable(),
    internalNotes: optionalText(10_000),
  })
  .strict();
export type VendorNotesRequest = z.infer<typeof vendorNotesRequest>;

/**
 * Where AMPM pays a vendor. RESTRICTED-BANK: `vendors.vendor_bank_details`. A paper alone, such as a cancelled
 * cheque or the bank's letter: no account number is ever typed into AMPM, sent in an answer or written to a log.
 */
export const vendorBankDetails = z
  .object({
    /** Null until Finance has attached one. It is opened through a link that lasts 15 minutes. */
    paper: z
      .object({ versionNumber: z.number().int().positive(), addedAt: isoDateTime })
      .strict()
      .nullable(),
  })
  .strict();
export type VendorBankDetails = z.infer<typeof vendorBankDetails>;
