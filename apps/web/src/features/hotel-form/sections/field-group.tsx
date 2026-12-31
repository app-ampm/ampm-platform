import type { ReactNode } from "react";

import { partHeadingStyles } from "../form-card.styles";

const QUESTIONS = "flex min-w-0 flex-col gap-6";

/**
 * A group of a section's questions under its own heading ("Address", "Getting there"), straight on the
 * page: the page's h1 is the section, each group an h2, so a screen reader can move between them.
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
    <section aria-labelledby={id} className={QUESTIONS}>
      <h2 id={id} className={partHeadingStyles}>
        {heading}
      </h2>
      {children}
    </section>
  );
}

/**
 * Questions that need no heading of their own, apart from the ones before and after them.
 *
 *   <FieldPart><TextField … /></FieldPart>
 */
export function FieldPart({ children }: { readonly children: ReactNode }) {
  return <div className={QUESTIONS}>{children}</div>;
}

/** Two short questions side by side from a tablet, stacked on a phone. */
export const PAIR_STYLES = "grid gap-x-6 gap-y-6 md:grid-cols-2";

/** Two questions with a short label and a short answer (a length and a width): side by side on a phone too. */
export const SHORT_PAIR_STYLES = "grid grid-cols-2 gap-x-3.5 gap-y-6 md:gap-x-6";

/** A name (`TRIO_NAME_STYLES`) and two short figures: side by side from a tablet, the name over the two on a phone. */
export const TRIO_STYLES = "grid grid-cols-2 gap-x-3.5 gap-y-6 md:grid-cols-3 md:gap-x-5";
export const TRIO_NAME_STYLES = "col-span-2 md:col-span-1";
