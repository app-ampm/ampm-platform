import { useLayoutAt } from "../layout/use-layout-at";

/**
 * How `SignInLayout` arranges the page: `phone` below 768 (a picture, and the form on a sheet that rises
 * over it), `band` from 768 to 1023 (the picture across the top, the form in a column under it; half of
 * 768 is too narrow for a form) and `split` from 1024 (the picture beside the form).
 */
export type SignInLayoutMode = "phone" | "band" | "split";

/**
 * The arrangement `SignInLayout` uses at the current window, for content that changes with it: a code's
 * cells (six boxes on a phone, six fields at a desk) or a card's tone. A server render knows no window, so
 * it is a phone until the client takes over.
 *
 *   const mode = useSignInLayoutMode();
 *   <OtpInput look={mode === "phone" ? "boxes" : "field"} … />
 */
export function useSignInLayoutMode(): SignInLayoutMode {
  const isSplit = useLayoutAt("lg");
  const isBand = useLayoutAt("md");
  if (isSplit) return "split";
  return isBand ? "band" : "phone";
}
