import type { LeadView } from "@ampm/core";
import { FilterChip } from "@ampm/ui";

import { isCallDue } from "./lead-signals";
import type { LeadsView } from "./lead-filters";
import { useMyUserId } from "./lead-pickers";
import { isOpenLead } from "./sales.format";

const LABELS: readonly { readonly key: LeadsView; readonly label: string }[] = [
  { key: "everyone", label: "Everyone" },
  { key: "new", label: "New" },
  { key: "mine", label: "Mine" },
  { key: "call", label: "Needs a call" },
  { key: "unowned", label: "No owner" },
];

/** How many open leads each view holds. */
function countsOf(
  leads: readonly LeadView[],
  myUserId: string | undefined,
): Record<LeadsView, number> {
  const open = leads.filter((lead) => isOpenLead(lead.status));
  const now = Date.now();
  return {
    everyone: open.length,
    new: open.filter((lead) => lead.status === "new").length,
    mine: open.filter((lead) => myUserId !== undefined && lead.ownerUserId === myUserId).length,
    call: open.filter((lead) => isCallDue(lead, now)).length,
    unowned: open.filter((lead) => lead.ownerUserId === null).length,
  };
}

export interface LeadsViewChipsProps {
  /** Every loaded lead, whatever the view; null while more wait unloaded, when a count would be wrong. */
  readonly all: readonly LeadView[] | null;
  readonly view: LeadsView | null;
  readonly onView: (view: LeadsView) => void;
}

/** The ways to look at the leads (Admin-Leads), each with how many it holds. */
export function LeadsViewChips({ all, view, onView }: LeadsViewChipsProps) {
  const myUserId = useMyUserId();
  const counts = all ? countsOf(all, myUserId) : null;
  return LABELS.map(({ key, label }) => (
    <FilterChip
      key={key}
      label={label}
      count={counts?.[key]}
      selected={view === key}
      onPress={() => onView(key)}
      testID={`leads-view-${key}`}
    />
  ));
}
