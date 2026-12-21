import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { SectionHeading } from "@/components/site";

import {
  COMPARISON_MARK_LABELS,
  COMPARISON_ROWS,
  COMPARISON_STAGES,
  type ComparisonRow,
} from "./how-it-works-content";
import { COMPARISON_HEADING_ID } from "./how-it-works-ids";

/** A check in a deep peacock circle, or "Not included" in words: never a mark or a colour alone. */
function ComparisonMark({ isIncluded }: { readonly isIncluded: boolean }) {
  if (!isIncluded)
    return (
      <span className={textStyles({ tone: "muted", weight: "semibold" })}>
        {COMPARISON_MARK_LABELS.excluded}
      </span>
    );
  return (
    <span className="on-peacock inline-flex size-9 items-center justify-center rounded-full bg-surface">
      <SiteIcon name="check" className="size-5 text-primary" />
      <span className="sr-only">{COMPARISON_MARK_LABELS.included}</span>
    </span>
  );
}

function ComparisonBodyRow({ row }: { readonly row: ComparisonRow }) {
  return (
    <tr className="border-t-1.5 border-subtle">
      <th
        scope="row"
        className={cn(textStyles({ weight: "bold" }), "py-3.5 pl-5 pr-4 text-left lg:text-lg")}
      >
        {row.label}
      </th>
      {COMPARISON_STAGES.map((stage, index) => (
        <td key={stage} className="px-2 py-3.5 text-center align-middle">
          <ComparisonMark isIncluded={row.included[index] === true} />
        </td>
      ))}
    </tr>
  );
}

/**
 * "Side by side" (PUB-07): what each stage includes, as a table on a cream card. From a tablet only, as
 * the boards have it: a phone has just read the same three lists one under the other.
 */
export function ComparisonTable() {
  return (
    <section aria-labelledby={COMPARISON_HEADING_ID} className="hidden flex-col gap-10 md:flex">
      <SectionHeading id={COMPARISON_HEADING_ID}>Side by side</SectionHeading>
      <div className="overflow-hidden rounded-2xl bg-surface-elevated">
        <table aria-labelledby={COMPARISON_HEADING_ID} className="w-full table-fixed">
          <thead>
            <tr>
              <td className="w-2/5" />
              {COMPARISON_STAGES.map((stage) => (
                <th
                  key={stage}
                  scope="col"
                  className={cn(
                    textStyles({ variant: "heading", align: "center" }),
                    "px-2 pb-3.5 pt-5 text-xl font-normal lg:text-2xl",
                  )}
                >
                  {stage}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <ComparisonBodyRow key={row.label} row={row} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
