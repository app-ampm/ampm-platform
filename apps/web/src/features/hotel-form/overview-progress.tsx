import { HOTEL_FORM_SECTION_KEYS, type HotelFormDraftSections } from "@ampm/core";
import { variants } from "@ampm/ui/styles";

import { sectionStatusOf } from "./section-status";

const segmentStyles = variants("h-3.5 flex-1 rounded-full", {
  variants: {
    status: {
      complete: "bg-highlight-deep",
      no_changes: "bg-highlight-deep",
      in_progress: "bg-brand",
      not_started: "bg-surface-inset",
    },
  },
});

/**
 * The seven sections as one bar in seven parts, in the form's order: done deep peacock, started gold, the
 * rest quiet (Hotel-2-Overview). For sight only: the line above it says how many are done.
 *
 *   <OverviewProgress sections={draft.sections} />
 */
export function OverviewProgress({ sections }: { readonly sections: HotelFormDraftSections }) {
  return (
    <div aria-hidden className="flex flex-row gap-1.5">
      {HOTEL_FORM_SECTION_KEYS.map((key) => (
        <span key={key} className={segmentStyles({ status: sectionStatusOf(sections[key]) })} />
      ))}
    </div>
  );
}
