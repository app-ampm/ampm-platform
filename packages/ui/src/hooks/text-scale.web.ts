/** What a browser's text is at when nobody changed it, in pixels. */
const USUAL_ROOT = 16;

let scale: number | undefined;

/**
 * How many times its usual size this browser sets text, which `fontScale` never says there: 2 for somebody who chose
 * text twice as large. Every size of ours grows with it, so a layout has that much less room. Read once, as the page
 * opens; zoom needs none of this, since the browser narrows the window by itself.
 */
export function browserTextScale(): number {
  if (typeof document === "undefined") return 1;
  scale ??= parseFloat(getComputedStyle(document.documentElement).fontSize) / USUAL_ROOT || 1;
  return scale;
}
