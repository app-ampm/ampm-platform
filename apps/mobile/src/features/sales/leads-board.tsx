import { ScrollView } from "react-native";

import type { LeadView } from "@ampm/core";
import { Stack, useLayoutAt, type PageLink } from "@ampm/ui";

import { LeadFocus } from "./lead-focus";
import { leadsByStage, leadToStartWith } from "./lead-signals";
import { LeadsBoardColumn } from "./leads-board-column";
import { boardStatuses } from "./sales.format";

export interface LeadsBoardProps {
  /** The loaded leads, newest first; each column keeps that order. */
  readonly leads: readonly LeadView[];
  /** Adds the Closed column at the end; closed (lost) leads stay off the board until asked for. */
  readonly showClosed: boolean;
  readonly linkTo: (leadId: string) => PageLink;
}

/**
 * The leads as a board (ALeads, from 768 up): one column per stage in the status machine's order, New to Joined, plus
 * Closed at the end when `showClosed`. The columns share the board's width down to their floor and scroll sideways past
 * it, out to the page's edge. Under it stands the lead to start with, whose card has the gold line; on a tablet, which
 * shows the first stages only, over it.
 *
 *   <LeadsBoard leads={page.items} showClosed={false} linkTo={linkTo} />
 */
export function LeadsBoard({ leads, showClosed, linkTo }: LeadsBoardProps) {
  const stages = leadsByStage(leads);
  const isDesk = useLayoutAt("lg");
  const now = Date.now();
  const first = leadToStartWith(leads, now);
  const focus = first ? <LeadFocus lead={first} now={now} link={linkTo(first.id)} /> : null;
  return (
    <Stack gap={9}>
      {isDesk ? null : focus}
      <ScrollView
        horizontal
        className="md:-mx-6 lg:-mx-8"
        // grow: the columns fill the board when they fit, and push it wider (scrolling) when not.
        contentContainerClassName="min-w-full grow gap-3 pb-2 md:px-6 lg:px-8"
        accessibilityLabel="Leads by stage"
        testID="leads-board"
      >
        {boardStatuses(showClosed).map((status) => (
          <LeadsBoardColumn
            key={status}
            status={status}
            floor={isDesk ? "min-w-32" : "min-w-56"}
            leads={stages.get(status) ?? []}
            now={now}
            firstId={first?.id}
            linkTo={linkTo}
          />
        ))}
      </ScrollView>
      {isDesk ? focus : null}
    </Stack>
  );
}
