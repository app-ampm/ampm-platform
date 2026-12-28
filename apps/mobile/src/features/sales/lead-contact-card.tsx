import { formatDay, formatPhone, type ContactProof, type LeadView } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { firstName } from "./lead-signals";

const CONFIRMED = "They confirmed it with our code";

/** Under a mobile or an email the lead proved is theirs (D-442); a code that went to both proves one of them. */
function confirmedLine(lead: LeadView, address: Exclude<ContactProof, "either">) {
  if (!lead.contactConfirmedAt) return undefined;
  if (lead.contactConfirmedBy === address) return CONFIRMED;
  return lead.contactConfirmedBy === "either" && address === "email"
    ? "They confirmed this or the mobile with our code"
    : undefined;
}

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
          {
            key: "phone",
            label: "Mobile",
            value: lead.phone && formatPhone(lead.phone),
            detail: confirmedLine(lead, "mobile"),
          },
          {
            key: "email",
            label: "Email",
            value: lead.email,
            detail: confirmedLine(lead, "email"),
          },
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
