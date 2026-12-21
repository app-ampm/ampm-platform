import { useLeadDemo, useStaffAccess } from "@ampm/api-client";
import { formatDay, type LeadDemoView, type LeadStatus, type LeadView } from "@ampm/core";
import { Card, Row, Stack, StatusChip, Text, type StatusTone } from "@ampm/ui";

import { LeadDemoGrant, LeadDemoRevoke } from "./lead-demo-actions";
import { LeadFactRow } from "./lead-fact-row";
import { isOpenLead } from "./sales.format";

/** Granting opens a demo account, so it needs the account-create key (D-205), as Convert does. */
const DEMO_GRANT = "crm.accounts.create";
const DEMO_REVOKE = "crm.accounts.update";

interface DemoStage {
  readonly label: string;
  readonly tone: StatusTone;
}

/**
 * Where the demo stands: a live or revoked demo says so; otherwise the lead's stage does, offered (the
 * lead has the next move) or accessed (done). Other stages do not say.
 */
const LEAD_STAGE: Partial<Record<LeadStatus, DemoStage>> = {
  demo_offered: { label: "Offered", tone: "warning" },
  demo_accessed: { label: "Accessed", tone: "success" },
};

function stageOf(lead: LeadView, demo: LeadDemoView | null): DemoStage | undefined {
  if (demo?.status === "active") return { label: "Live", tone: "success" };
  if (demo?.status === "revoked") return { label: "Revoked", tone: "neutral" };
  return LEAD_STAGE[lead.status];
}

/** The demo's mobile and its last sign-in, once there is a demo. */
function DemoFacts({ demo, labelTone }: { demo: LeadDemoView; labelTone: "muted" | "body" }) {
  const lastSignIn = demo.lastSignInAt
    ? formatDay(demo.lastSignInAt, { style: "data" })
    : "Not yet";
  return (
    <>
      <LeadFactRow label="Demo mobile" value={demo.phone} isData labelTone={labelTone} />
      <LeadFactRow label="Last signed in" value={lastSignIn} isData labelTone={labelTone} />
    </>
  );
}

/** Grant, grant again or revoke, as the role and the demo allow; nothing on a closed lead. */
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
 * Demo access on T3 (TW-11, Flow 1, D-205): gold glass while a demo is live or the lead is at the demo
 * stage, base glass otherwise. It says whether the enquiry asked for a demo, the demo's mobile and last
 * sign-in once granted, and offers Grant demo or Revoke to Sales.
 *
 *   <LeadDemoCard lead={lead} />
 */
export function LeadDemoCard({ lead }: { readonly lead: LeadView }) {
  const demo = useLeadDemo(lead.id).data?.demo ?? null;
  const stage = stageOf(lead, demo);
  const isGold = stage !== undefined && demo?.status !== "revoked";
  const labelTone = isGold ? "body" : "muted";
  return (
    <Card tone={isGold ? "gold" : "glass"} className="md:p-6" testID="lead-demo">
      <Stack gap={3.5}>
        <Row gap={2} justify="between">
          <Text variant="subheading" className="flex-1">
            Demo access
          </Text>
          {stage ? <StatusChip label={stage.label} tone={stage.tone} size="sm" /> : null}
        </Row>
        <LeadFactRow
          label="Demo requested"
          value={lead.requestedDemo ? "Yes" : "No"}
          labelTone={labelTone}
        />
        {demo ? <DemoFacts demo={demo} labelTone={labelTone} /> : null}
        <DemoAction lead={lead} demo={demo} />
      </Stack>
    </Card>
  );
}
