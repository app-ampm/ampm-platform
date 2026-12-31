import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { formPanelStyles } from "./form-card.styles";

/**
 * A quiet panel beside the form: a gold icon, a short heading and what it says.
 *
 *   <QuietPanel id="hf-who-sees" icon="lock" heading="Who sees this?"><p>…</p></QuietPanel>
 */
export function QuietPanel({
  id,
  icon,
  heading,
  children,
}: {
  /** The heading's id: the panel is the region it names. */
  readonly id: string;
  readonly icon: SiteIconName;
  readonly heading: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn(formPanelStyles, "flex-row gap-3.5 md:gap-4")}>
      <SiteIcon name={icon} className="mt-0.5 text-accent" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h2 id={id} className={textStyles({ variant: "subheading", tone: "primary" })}>
          {heading}
        </h2>
        {children}
      </div>
    </section>
  );
}
