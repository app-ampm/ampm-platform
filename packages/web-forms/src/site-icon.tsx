import { createElement } from "react";

import { cn, iconOutlines, type OutlineName } from "@ampm/ui/styles";

import { formOutlines, type FormOutlineName } from "./form-outlines";

/** The outlines the website can draw: the kit's, and the few only its forms need. */
export type SiteIconName = OutlineName | FormOutlineName;

const outlines = { ...iconOutlines, ...formOutlines };

export interface SiteIconProps {
  readonly name: SiteIconName;
  /** Its size and colour as classes ("size-4 text-alert"); 20 in the colour of the text around it by default. */
  readonly className?: string | undefined;
}

/**
 * An outline icon on the DOM, the same shapes the apps draw. Always beside the words that carry the
 * meaning, so screen readers skip it.
 *
 *   <SiteIcon name="check" className="size-3.5" />
 */
export function SiteIcon({ name, className }: SiteIconProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      {outlines[name].map(([element, attributes], index) =>
        // The shapes of one icon never change order, so their place is their key.
        createElement(element, { key: index, ...attributes }),
      )}
    </svg>
  );
}
