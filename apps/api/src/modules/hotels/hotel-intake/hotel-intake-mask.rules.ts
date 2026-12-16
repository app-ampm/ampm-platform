import type { Prisma } from "../../../generated/prisma/client.js";

/**
 * What masking a contributor writes in place of their details (Slice 14c, D-201): a correction message,
 * which may not be blank, and any value of the change log that carried their name or mobile.
 */
export const MASKED_TEXT = "[masked]";

/** The last ten digits of a mobile: an Indian number however it was written (+91, spaces, dashes). */
const NATIONAL_DIGITS = 10;

/** Who to mask: a contributor's name and mobile as they were before masking. */
export interface MaskTarget {
  readonly fullName: string;
  readonly phone: string;
}

/** The national digits of a mobile, or null when it holds too few to match safely. */
function nationalDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= NATIONAL_DIGITS ? digits.slice(-NATIONAL_DIGITS) : null;
}

/** Escapes a name for use inside a regular expression. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** One string masked: wholly when it holds the mobile's digits, else the name wherever it appears. */
function maskString(value: string, target: MaskTarget): string {
  const digits = nationalDigits(target.phone);
  if (digits && value.replace(/\D/g, "").includes(digits)) return MASKED_TEXT;
  const name = target.fullName.trim();
  if (name.length < 2) return value;
  return value.replace(new RegExp(escapeRegExp(name), "gi"), MASKED_TEXT);
}

/**
 * A change-log image with a contributor's name and mobile masked, at any depth: a string holding the
 * mobile's ten digits (written any way) becomes "[masked]", and the name is replaced wherever it appears,
 * case ignored. Keys are left as they are. Answers the same value when nothing matched, so a caller can
 * write only the rows that changed.
 *
 * @example
 * maskJson({ name: "Asha Rao", phone: "+91 98765 43210" }, { fullName: "Asha Rao", phone: "+919876543210" });
 * // { name: "[masked]", phone: "[masked]" }
 */
export function maskJson(value: Prisma.JsonValue, target: MaskTarget): Prisma.JsonValue {
  if (typeof value === "string") return maskString(value, target);
  if (Array.isArray(value)) {
    const items = value.map((item) => maskJson(item, target));
    return items.every((item, index) => item === value[index]) ? value : items;
  }
  if (value !== null && typeof value === "object") {
    let changed = false;
    const out: Prisma.JsonObject = {};
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue;
      const masked = maskJson(item, target);
      out[key] = masked;
      if (masked !== item) changed = true;
    }
    return changed ? out : value;
  }
  return value;
}
