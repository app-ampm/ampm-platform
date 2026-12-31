import { formatPhone, type ContactProof, type LeadView } from "@ampm/core";
import { useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { LeadManage } from "./lead-manage";
import { firstName } from "./lead-signals";
import { isOpenLead } from "./sales.format";

const CONFIRMED = "They confirmed it with our code";

/** Under a mobile or an email the lead proved is theirs (D-442); a code that went to both proves one of them. */
function confirmedLine(lead: LeadView, address: Exclude<ContactProof, "either">) {
  if (!lead.contactConfirmedAt) return undefined;
  if (lead.contactConfirmedBy === address) return CONFIRMED;
  return lead.contactConfirmedBy === "either" && address === "email"
    ? "They confirmed this or the mobile with our code"
    : undefined;
}

/** Who has the lead; one that has ended may have nobody, and then says nothing of it. */
function ownerFact(lead: LeadView) {
  if (!lead.ownerName && !isOpenLead(lead.status)) return [];
  return [{ key: "owner", label: "Looked after by", value: lead.ownerName ?? "Nobody yet" }];
}

/**
 * Who the lead is (ALead's "Rohit Malhotra"): how to reach them, who looks after them and whether they want news; and
 * for Sales what can be done with the lead beside its next step.
 *
 *   <LeadAboutPanel lead={lead} />
 */
export function LeadAboutPanel({ lead }: { readonly lead: LeadView }) {
  // Beside the page's parts the panel is too narrow for an email to stand whole after its label.
  const isNarrow = useLayoutAt("lg");
  return (
    <Panel title={`About ${firstName(lead.name)}`} testID="lead-contact">
      <FactRows
        isStacked={isNarrow}
        items={[
          {
            key: "phone",
            label: "Mobile",
            value: lead.phone && formatPhone(lead.phone),
            detail: confirmedLine(lead, "mobile"),
            isCopied: true,
          },
          {
            key: "email",
            label: "Email",
            value: lead.email,
            detail: confirmedLine(lead, "email"),
            isCopied: true,
          },
          ...ownerFact(lead),
          {
            key: "news",
            label: "News from us",
            value: lead.consentMarketing ? "Said yes" : "Said no",
          },
        ]}
      />
      <LeadManage lead={lead} />
    </Panel>
  );
}
