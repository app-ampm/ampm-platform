/** Why a GST number is refused, in the words the form and the API both use. */
export const GSTIN_REFUSAL = "Enter the 15 characters of the GST number, such as 08ABCDE1234F1Z5.";

/** A state's code (01 to 38, 97 or 99), the holder's PAN, which registration of theirs it is, Z, a check. */
const GSTIN = /^(?:0[1-9]|[12]\d|3[0-8]|9[79])[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/**
 * A GST number as it is stored, in capitals and without the spaces people type, or null when it does not read as
 * one. Only its form is checked: whether it is registered is for whoever pays the vendor to look up.
 *
 * @example
 * normaliseGstin("08 abcde1234f 1z5"); // "08ABCDE1234F1Z5"
 * normaliseGstin("08ABCDE1234F1"); // null
 */
export function normaliseGstin(text: string): string | null {
  const compact = text.replace(/[\s-]/g, "").toUpperCase();
  return GSTIN.test(compact) ? compact : null;
}
