import { textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { sectionPath } from "./hotel-form-routes";
import { OVERVIEW_COPY } from "./overview-copy";

const COPY = OVERVIEW_COPY.quickStart;

/**
 * "Short on time?" on deep peacock (Hotel-2-Overview): the fact sheet section first, where the fact sheet,
 * floor plans and photos are sent.
 *
 *   <QuickStart />
 */
export function QuickStart() {
  return (
    <section
      aria-labelledby="hf-quick-start"
      className="on-peacock flex flex-col gap-2.5 rounded-2xl bg-surface p-5 text-primary md:rounded-3xl md:p-6"
    >
      <h2 id="hf-quick-start" className={textStyles({ variant: "heading" })}>
        {COPY.heading}
      </h2>
      <p className={textStyles({ tone: "body" })}>{COPY.body}</p>
      <ButtonLink href={sectionPath("fact_sheet_media")} icon="upload" className="mt-1">
        {COPY.link}
      </ButtonLink>
    </section>
  );
}
