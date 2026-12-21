import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { SectionHeading } from "@/components/site";

import { FAQ_ITEMS, type FaqItem } from "./how-it-works-content";
import { FAQ_HEADING_ID } from "./how-it-works-ids";

const QUESTION = cn(textStyles({ variant: "heading" }), "text-balance");
const ANSWER = cn(textStyles({ tone: "muted" }), "md:text-lg");

/**
 * One question on a phone: a native details and summary, so the keyboard (Tab, then Enter or Space) and
 * screen readers get the disclosure without script. Closed, as the board has it.
 */
function FoldedQuestion({ item }: { readonly item: FaqItem }) {
  return (
    <details className="group border-t-1.5 border-subtle py-1.5">
      <summary
        className={cn(
          "flex min-h-12 cursor-pointer list-none items-center justify-between gap-2.5 rounded-sm",
          focusRingStyles,
        )}
      >
        <h3 className={QUESTION}>{item.question}</h3>
        <SiteIcon
          name="chevron-down"
          className="size-5 shrink-0 text-primary transition-transform duration-base group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <p className={cn(ANSWER, "pb-3.5 pt-0.5")}>{item.answer}</p>
    </details>
  );
}

/**
 * "Questions people ask": the answers folded on a phone and all in view beside the heading from a
 * tablet. The browser draws one of the two lists and hides the other from everyone, screen readers
 * included.
 */
export function FaqSection() {
  return (
    <section
      aria-labelledby={FAQ_HEADING_ID}
      className="flex flex-col gap-4.5 lg:grid lg:grid-cols-5 lg:gap-16"
    >
      <SectionHeading id={FAQ_HEADING_ID} className="lg:col-span-2">
        Questions people ask
      </SectionHeading>
      <div className="md:hidden">
        {FAQ_ITEMS.map((item) => (
          <FoldedQuestion key={item.question} item={item} />
        ))}
      </div>
      <ul className="hidden flex-col md:flex lg:col-span-3">
        {FAQ_ITEMS.map((item) => (
          <li
            key={item.question}
            className="flex flex-col gap-2.5 border-t-1.5 border-subtle py-5.5"
          >
            <h3 className={QUESTION}>{item.question}</h3>
            <p className={ANSWER}>{item.answer}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
