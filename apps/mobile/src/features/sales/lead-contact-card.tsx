import { formatDay, type LeadView } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { firstName } from "./lead-signals";

/**
 * How to reach a lead, where they came from and what they asked for (Admin-Lead's "About"): the facts
 * that do not fit the line under their name.
 *
 *   <LeadContactCard lead={lead} />
 */
export function LeadContactCard({ lead }: { readonly lead: LeadView }) {
  return (
    <Panel title={`About ${firstName(lead.name)}`} testID="lead-contact">
      <FactRows
        items={[
          { key: "phone", label: "Mobile", value: lead.phone },
          { key: "email", label: "Email", value: lead.email },
          { key: "source", label: "Found us on", value: lead.source.name },
          { key: "since", label: "Since", value: formatDay(lead.createdAt) },
          { key: "wants", label: "Asked for", value: lead.requirements },
          {
            key: "news",
            label: "News from us",
            value: lead.consentMarketing ? "Said yes" : "Said no",
          },
        ]}
      />
    </Panel>
  );
}
