import { useProgrammeFileLink } from "@ampm/api-client";
import type { ProgrammeFileRequest } from "@ampm/core";
import { Button, Row, type IconName } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

type As = ProgrammeFileRequest["as"];

const LOOK: Readonly<Record<As, { label: string; icon: IconName; spoken: string }>> = {
  pdf: { label: "PDF", icon: "printer", spoken: "as a PDF to print" },
  calendar: { label: "Calendar", icon: "calendar-days", spoken: "for your calendar" },
};

export interface ProgrammeButtonsProps {
  readonly projectId: string;
  /** The function they are of; null is the whole programme. */
  readonly functionId: string | null;
  /** What it is of, for a screen reader: "Sangeet", "the whole programme". */
  readonly name: string;
  /** Whether there is anything to print: a function AMPM has shared no timings of has only its day. */
  readonly hasPdf: boolean;
  /** `button` (default) in a list of them; `link` beside a heading. */
  readonly look?: "button" | "link" | undefined;
  /** What the calendar's says where it stands alone: "Add to my calendar". */
  readonly calendarLabel?: string | undefined;
}

function ProgrammeButton({
  as,
  projectId,
  functionId,
  name,
  look = "button",
  calendarLabel,
}: Omit<ProgrammeButtonsProps, "hasPdf"> & { readonly as: As }) {
  const { icon, spoken, ...own } = LOOK[as];
  const label = (as === "calendar" ? calendarLabel : undefined) ?? own.label;
  const link = useProgrammeFileLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) =>
    link.mutate({ as, functionId }, callbacks),
  );
  return (
    <Button
      variant={look === "link" ? "link" : "secondary"}
      size={calendarLabel && look === "button" ? "md" : "sm"}
      icon={calendarLabel ? undefined : icon}
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`${label}: ${name}, ${spoken}`}
      testID={`programme-${as}-${functionId ?? "all"}`}
    >
      {label}
    </Button>
  );
}

/**
 * A programme to keep (CP-23, CP-38, D-339): as a PDF to print, and as the days for a phone's calendar. Each is made as
 * things stand when it is pressed, from what the family reads and nothing else.
 *
 *   <ProgrammeButtons projectId={wedding.id} functionId={fn.id} name={fn.name} hasPdf={fn.sharedLines > 0} />
 */
export function ProgrammeButtons({ hasPdf, ...of }: ProgrammeButtonsProps) {
  return (
    <Row gap={2} wrap>
      {hasPdf ? <ProgrammeButton as="pdf" {...of} /> : null}
      <ProgrammeButton as="calendar" {...of} />
    </Row>
  );
}
