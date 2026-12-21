import { Chip } from "@/components/site/chip";

import { SECTION_ICON, SECTION_TONE, type SectionStatus } from "./section-status";
import { SECTIONS_COPY } from "./sections-copy";

/**
 * A section's status as its pill: Done, Started, Not started, or No changes on a refresh.
 *
 *   <SectionStatusChip status={sectionStatusOf(draft.sections.rooms)} />
 */
export function SectionStatusChip({
  status,
  className,
}: {
  readonly status: SectionStatus;
  readonly className?: string | undefined;
}) {
  return (
    <Chip
      tone={SECTION_TONE[status]}
      size="lg"
      icon={SECTION_ICON[status] ?? null}
      className={className}
    >
      {SECTIONS_COPY.status[status]}
    </Chip>
  );
}
