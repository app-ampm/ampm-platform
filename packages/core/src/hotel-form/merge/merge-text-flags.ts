import type { HotelMergeFlag } from "../../schemas/hotel-form-merge";

/*
 * Client free text that holds contact details (plan §4.6): a phone number, an email address or a link.
 * Such a value is flagged and kept out of bulk accept, because it would put contact details before
 * clients. Deliberately broad: a false flag costs the reviewer one click.
 */

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const URL_LIKE =
  /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|in|net|org|co|info|biz|travel|hotel)\b/i;
/** Seven or more digits, allowing spaces, dots, hyphens and brackets between them, and a leading +. */
const PHONE = /\+?\d(?:[\s().-]*\d){6,}/;

/**
 * The kinds of contact detail a text holds, in a fixed order.
 *
 * @example
 * textFlags("Call +91 98765 43210 or mail sales@example.com"); // ["phone", "email"]
 */
export function textFlags(text: string): HotelMergeFlag[] {
  const flags: HotelMergeFlag[] = [];
  if (PHONE.test(text)) flags.push("phone");
  if (EMAIL.test(text)) flags.push("email");
  if (URL_LIKE.test(text.replace(EMAIL, " "))) flags.push("url");
  return flags;
}
