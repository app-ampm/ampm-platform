/**
 * An app on a phone is updated days or weeks after the API. New fields in an answer are no trouble to an app that sends
 * this header: it leaves out what it doesn't know. The apps from before it fail on them, so they are not sent any
 * (`takesNewFields` of the API's request context), and a new field is optional, since the API may be put back to the
 * version from before it. A change the newer apps can't live with raises `CONTRACT`, and `OLDEST_CONTRACT` when the API stops serving
 * the apps from before it; those then say "Update AMPM" instead of failing page by page (D-462).
 */

/** The request header with which an app says which contract it was written for. */
export const CONTRACT_HEADER = "x-ampm-contract";
/** Raised by one when an answer loses or changes something an older app reads, or a request must hold something new. */
export const CONTRACT = 1;
/** The oldest one the API still serves. */
export const OLDEST_CONTRACT = 1;

/**
 * Whether the API serves whoever sent this header. A caller that sends none, or nonsense, is served: the website, a
 * provider, and the apps from before there was one.
 *
 * @example
 * isContractServed("1"); // true, until OLDEST_CONTRACT is 2
 */
export function isContractServed(header: string | undefined, oldest = OLDEST_CONTRACT): boolean {
  return header === undefined || !/^\d{1,6}$/.test(header) || Number(header) >= oldest;
}
