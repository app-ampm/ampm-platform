import { formatDay, type LeadView } from "@ampm/core";
import { Section } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { formatStay } from "./sales.format";

/**
 * What the lead has in mind and how they found AMPM (ALead's "What he wants").
 *
 *   <LeadWishesPart lead={lead} />
 */
export function LeadWishesPart({ lead }: { readonly lead: LeadView }) {
  const guests = lead.guestEstimate;
  return (
    <Section title="What they want" testID="lead-wishes">
      <FactRows
        items={[
          { key: "where", label: "Where", value: lead.destinationText },
          {
            key: "when",
            label: "When",
            value: formatStay(lead.tentativeDateFrom, lead.tentativeDateTo),
          },
          { key: "guests", label: "Guests", value: guests === null ? null : `About ${guests}` },
          { key: "wants", label: "Asked for", value: lead.requirements },
          { key: "source", label: "Found us through", value: lead.source.name },
          { key: "since", label: "Came in", value: formatDay(lead.createdAt) },
        ]}
      />
    </Section>
  );
}
