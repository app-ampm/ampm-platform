import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { formCardStyles } from "../form-card.styles";

/**
 * A group of a section's questions on a cream card under its own heading ("Address", "Getting there"):
 * the page's h1 is the section, each group an h2, so a screen reader can move between them.
 *
 *   <FieldGroup id="hf-property-address" heading="Address">…</FieldGroup>
 */
export function FieldGroup({
  id,
  heading,
  children,
}: {
  readonly id: string;
  readonly heading: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn(formCardStyles, "gap-4.5")}>
      <h2 id={id} className={textStyles({ variant: "heading" })}>
        {heading}
      </h2>
      {children}
    </section>
  );
}

/** Two short questions side by side from a tablet, stacked on a phone. */
export const PAIR_STYLES = "grid gap-4.5 md:grid-cols-2 md:gap-x-3.5";

/** Three short questions side by side from a tablet, stacked on a phone. */
export const TRIO_STYLES = "grid gap-4.5 md:grid-cols-3 md:gap-x-3.5";
