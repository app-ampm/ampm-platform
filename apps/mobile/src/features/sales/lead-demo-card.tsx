import { useLeadDemo, useStaffAccess } from "@ampm/api-client";
import { formatDay, type LeadDemoView, type LeadStatus, type LeadView } from "@ampm/core";
import { StatusChip, Text, type StatusTone } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { LeadDemoGrant, LeadDemoRevoke } from "./lead-demo-actions";
import { isOpenLead } from "./sales.format";

/** Granting opens a demo account, so it needs the account-create key (D-205), as an invitation does. */
const DEMO_GRANT = "crm.accounts.create";
const DEMO_REVOKE = "crm.accounts.update";

interface DemoStage {
  readonly label: string;
  readonly tone: StatusTone;
}

/**
 * Where the demo stands: an open or closed demo says so; otherwise the lead's stage does, offered (the
 * lead has the next move) or used (done). Other stages do not say.
 */
const LEAD_STAGE: Partial<Record<LeadStatus, DemoStage>> = {
  demo_offered: { label: "Offered", tone: "warning" },
  demo_accessed: { label: "Used", tone: "success" },
};

function stageOf(lead: LeadView, demo: LeadDemoView | null): DemoStage | undefined {
  if (demo?.status === "active") return { label: "Open", tone: "success" };
  if (demo?.status === "revoked") return { label: "Closed", tone: "neutral" };
  return LEAD_STAGE[lead.status];
}

/** Open it, open it again or close it, as the role and the demo allow; nothing on a closed lead. */
function DemoAction({ lead, demo }: { lead: LeadView; demo: LeadDemoView | null }) {
  const access = useStaffAccess();
  if (!isOpenLead(lead.status)) return null;
  if (demo?.status === "active") {
    return access.holds(DEMO_REVOKE) ? <LeadDemoRevoke leadId={lead.id} demo={demo} /> : null;
  }
  if (!access.holds(DEMO_GRANT)) return null;
  return (
    <LeadDemoGrant
      leadId={lead.id}
      initialPhone={demo?.phone ?? lead.phone ?? ""}
      hasEmail={lead.email !== null}
      isRegrant={demo !== null}
    />
  );
}

/**
 * The lead's demo (Admin-Lead, TW-11, Flow 1, D-205): whether it is open, the mobile that signs in to it
 * and when it last did, or whether they asked for one; and for Sales the button that opens or closes it.
 *
 *   <LeadDemoCard lead={lead} />
 */
export function LeadDemoCard({ lead }: { readonly lead: LeadView }) {
  const demo = useLeadDemo(lead.id).data?.demo ?? null;
  const stage = stageOf(lead, demo);
  const lastSignIn = demo?.lastSignInAt ? formatDay(demo.lastSignInAt) : "Not yet";
  return (
    <Panel
      title="Their demo"
      trailing={stage ? <StatusChip label={stage.label} tone={stage.tone} size="sm" /> : undefined}
      testID="lead-demo"
    >
      {demo ? (
        <FactRows
          items={[
            { key: "demo-mobile", label: "Mobile", value: demo.phone },
            { key: "demo-last", label: "Last sign-in", value: lastSignIn },
          ]}
        />
      ) : (
        <Text tone="muted">
          {lead.requestedDemo ? "They asked for a demo." : "They haven’t asked for a demo."}
        </Text>
      )}
      <DemoAction lead={lead} demo={demo} />
    </Panel>
  );
}
