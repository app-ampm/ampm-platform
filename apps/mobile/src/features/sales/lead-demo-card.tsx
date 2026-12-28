import { useLeadDemo, useStaffAccess } from "@ampm/api-client";
import {
  formatDay,
  formatPhone,
  type LeadDemoView,
  type LeadStatus,
  type LeadView,
} from "@ampm/core";
import { StatusChip, Text, type StatusTone } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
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
    return access.can(DEMO_REVOKE) ? <LeadDemoRevoke leadId={lead.id} demo={demo} /> : null;
  }
  if (!access.can(DEMO_GRANT)) return null;
  return <LeadDemoGrant lead={lead} demo={demo} />;
}

/** The demo's facts: what they sign in with, who opened it and when they were last in it. */
function demoFacts(demo: LeadDemoView): readonly FactRow[] {
  const lastSignIn = demo.lastSignInAt ? formatDay(demo.lastSignInAt) : "Not yet";
  return [
    { key: "demo-mobile", label: "Mobile", value: demo.phone && formatPhone(demo.phone) },
    { key: "demo-email", label: "Email", value: demo.email },
    {
      key: "demo-by",
      label: "Opened by",
      value: demo.isSelfOpened ? "Themselves, on the website" : "AMPM",
    },
    { key: "demo-last", label: "Last sign-in", value: lastSignIn },
  ];
}

/** Why there is no demo: asked for on the website it opens by itself, once they type the code (D-442). */
function noDemoWords(lead: LeadView): string {
  if (!lead.requestedDemo) return "They haven’t asked for a demo.";
  if (!isOpenLead(lead.status)) return "They asked for a demo.";
  if (lead.contactConfirmedAt) {
    return "They typed our code, but the demo couldn’t open by itself. “What’s happened” says why.";
  }
  return "They asked for a demo. It opens by itself when they type the code we sent; they haven’t yet.";
}

/**
 * The lead's demo (Admin-Lead, TW-11, Flow 1, D-205, D-442): whether it is open, who opened it, what signs in to it and
 * when it last did, or why there is none; and for Sales the button that closes it, or opens one by hand.
 *
 *   <LeadDemoCard lead={lead} />
 */
export function LeadDemoCard({ lead }: { readonly lead: LeadView }) {
  const demo = useLeadDemo(lead.id).data?.demo ?? null;
  const stage = stageOf(lead, demo);
  return (
    <Panel
      title="Their demo"
      trailing={stage ? <StatusChip label={stage.label} tone={stage.tone} size="sm" /> : undefined}
      testID="lead-demo"
    >
      {demo ? <FactRows items={demoFacts(demo)} /> : <Text tone="muted">{noDemoWords(lead)}</Text>}
      <DemoAction lead={lead} demo={demo} />
    </Panel>
  );
}
