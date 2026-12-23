/** Why an Instagram name is refused, in the words the form and the API both use. */
export const INSTAGRAM_REFUSAL = "Enter the Instagram name, such as @monsoonframes.";

/** The address of a profile, as someone copies it from the browser. */
const PROFILE_ADDRESS = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i;

/** What Instagram allows: letters, digits, dots and underscores, 30 at most. */
const HANDLE = /^[a-z0-9._]{1,30}$/;

/**
 * An Instagram name as it is stored: in small letters, without its @ sign, taken from the profile's address when
 * that is what was pasted. Null when it does not read as one.
 *
 * @example
 * normaliseInstagramHandle("@MonsoonFrames"); // "monsoonframes"
 * normaliseInstagramHandle("https://www.instagram.com/monsoonframes/?hl=en"); // "monsoonframes"
 */
export function normaliseInstagramHandle(text: string): string | null {
  const trimmed = text.trim();
  const name = PROFILE_ADDRESS.test(trimmed)
    ? trimmed.replace(PROFILE_ADDRESS, "").replace(/[/?#].*$/, "")
    : trimmed.replace(/^@/, "");
  const handle = name.toLowerCase();
  return HANDLE.test(handle) ? handle : null;
}
