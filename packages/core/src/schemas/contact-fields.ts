import { z } from "zod";

import { normaliseHotelPhone } from "../hotel-phone";
import { storableText } from "./common";

/* A phone and an email as a form sends them, each of which may be left empty. */

/**
 * A landline or a mobile, stored in E.164 with India as the default country. Left empty it is null; anything that
 * does not read as one full number is refused with `refusal`.
 *
 * @example
 * optionalPhone("Enter a full phone number").parse("98765 43210"); // "+919876543210"
 */
export function optionalPhone(refusal: string) {
  return storableText()
    .max(255)
    .nullable()
    .transform((text, ctx) => {
      if (text === null || text === "") return null;
      const phone = normaliseHotelPhone(text);
      if (phone !== null) return phone;
      ctx.addIssue({ code: "custom", message: refusal });
      return z.NEVER;
    });
}

/**
 * An email address in lower case; left empty it is null.
 *
 * @example
 * optionalEmail("Enter an email address").parse(" Asha@Example.com "); // "asha@example.com"
 */
export function optionalEmail(refusal: string) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().toLowerCase().pipe(z.email(refusal).max(255)).nullable(),
  );
}
