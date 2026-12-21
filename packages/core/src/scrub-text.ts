const UUID = "\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b";
const EMAIL = "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+";
/** An address with something after `?` or `#`: tokens and signatures travel there. */
const LONG_ADDRESS = "https?:\\/\\/[^\\s?#\"']+[?#][^\\s\"')]*";
const SECRET_PAIR = "\\b(?:token|key|sig|signature|secret|password|code|otp)=[^\\s&\"']+";
const LONG_TOKEN = "\\b[A-Za-z0-9_-]{32,}(?:\\.[A-Za-z0-9_-]+)*";
const PHONE = "\\+?\\d[\\d\\s-]{8,}\\d";

/** In order: a UUID is matched first, so that it is kept rather than read as a phone number or token. */
const PRIVATE_TEXT = new RegExp(
  `(${UUID})|(${EMAIL})|(${LONG_ADDRESS})|(${SECRET_PAIR})|(${LONG_TOKEN})|(${PHONE})`,
  "gi",
);

/**
 * Text with what could identify or sign in a person masked: email addresses, phone numbers, tokens and
 * whatever follows `?` or `#` in an address. Record ids (UUIDs) stay, to find the record by. For the
 * words of an error before they leave for the error tracker (D-254); a name in free text is not caught,
 * so callers still never put one there.
 *
 * @example
 * scrubText("No user asha@example.com, 98765 43210"); // "No user [email], [number]"
 */
export function scrubText(text: string): string {
  return text.replace(
    PRIVATE_TEXT,
    (match, uuid?: string, email?: string, address?: string, pair?: string, token?: string) => {
      if (uuid) return match;
      if (email) return "[email]";
      if (address) return address.split(/[?#]/)[0] ?? "";
      if (pair) return `${match.slice(0, match.indexOf("="))}=[redacted]`;
      return token ? "[token]" : "[number]";
    },
  );
}
