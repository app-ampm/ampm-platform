import { ScrollView } from "react-native";

import type { LeadView } from "@ampm/core";
import { useLayoutAt, type PageLink } from "@ampm/ui";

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
 * The leads as a board (Admin-Leads, from 768 up): one column per stage in the status machine's order,
 * New to Joined, plus Closed at the end when `showClosed`. The columns share the board's width down to
 * their floor and scroll sideways past it, out to the page's edge. One lead is gold: the one to start with.
 *
 *   <LeadsBoard leads={page.items} showClosed={false} linkTo={linkTo} />
 */
export function LeadsBoard({ leads, showClosed, linkTo }: LeadsBoardProps) {
  const stages = leadsByStage(leads);
  const floor = useLayoutAt("lg") ? "min-w-40" : "min-w-56";
  const now = Date.now();
  const firstId = leadToStartWith(leads, now)?.id;
  return (
    <ScrollView
      horizontal
      className="md:-mx-6 lg:-mx-8"
      // grow: the columns fill the board when they fit, and push it wider (scrolling) when not.
      contentContainerClassName="min-w-full grow gap-3 pb-2 md:px-6 lg:min-h-112 lg:px-8"
      accessibilityLabel="Leads by stage"
      testID="leads-board"
    >
      {boardStatuses(showClosed).map((status) => (
        <LeadsBoardColumn
          key={status}
          status={status}
          floor={floor}
          leads={stages.get(status) ?? []}
          now={now}
          firstId={firstId}
          linkTo={linkTo}
        />
      ))}
    </ScrollView>
  );
}
