import { formatShortDay, type LeadView } from "@ampm/core";
import { useRouter } from "expo-router";
import { Button, Callout } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";

import { firstName, isCallDue } from "./lead-signals";
import { isOpenLead, mergedInto } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import { useLeadManage } from "./use-lead-manage";

export interface LeadBannerProps {
  readonly lead: LeadView;
  /** Opens the note sheet: what a due call is answered with. */
  readonly onAdd: () => void;
}

/** Nobody looks after the lead: the first thing to settle. */
function NoOwner({ lead }: { readonly lead: LeadView }) {
  const { myUserId, setOwner, assigning } = useLeadManage(lead);
  return (
    <ActionBanner
      icon="user"
      title={`Nobody looks after ${firstName(lead.name)} yet`}
      action={
        myUserId ? (
          <Button
            variant="ink"
            loading={assigning}
            onPress={() => setOwner(myUserId)}
            testID="lead-banner-take"
          >
            I’ll look after them
          </Button>
        ) : undefined
      }
      testID="lead-banner"
    >
      Take the lead on, then call and tell us how it went.
    </ActionBanner>
  );
}

/** The call someone planned, today or already late. */
function CallDue({ lead, onAdd }: LeadBannerProps) {
  const now = new Date();
  const due = lead.nextFollowUpAt ?? now.toISOString();
  const day = formatShortDay(due, now);
  const isToday = day === formatShortDay(now.toISOString(), now);
  return (
    <ActionBanner
      icon="phone"
      title={isToday ? `Call ${firstName(lead.name)} today` : `The call was due ${day}`}
      action={
        <Button variant="ink" onPress={onAdd} testID="lead-banner-note">
          Add how it went
        </Button>
      }
      testID="lead-banner"
    >
      Add a note once you’ve spoken, and pick when to call again.
    </ActionBanner>
  );
}

/** They are a client now: the account is where the work goes on. */
function Joined({ accountId }: { readonly accountId: string }) {
  const router = useRouter();
  return (
    <Callout
      kind="success"
      title="They’ve joined"
      action={{
        label: "Open the client account",
        onPress: () =>
          router.push({ pathname: "/leads/accounts/[accountId]", params: { accountId } }),
      }}
    >
      Subscriptions, agreements and enquiries are on the client account.
    </Callout>
  );
}

/** Closed: why, or the lead it was merged into, where its history is now. */
function Closed({ lead }: { readonly lead: LeadView }) {
  const router = useRouter();
  const originalId = mergedInto(lead);
  if (originalId === null) {
    return (
      <Callout kind="info" title="This lead is closed">
        {lead.closedReason ?? undefined}
      </Callout>
    );
  }
  return (
    <Callout
      kind="info"
      title="Merged into another lead"
      action={{
        label: "Open that lead",
        onPress: () => router.push({ pathname: "/leads/[id]", params: { id: originalId } }),
      }}
    >
      It was the same person. What happened here is on that lead now.
    </Callout>
  );
}

/**
 * The one thing a lead needs now, in gold over its page (Admin-Lead): someone to look after it, or the
 * call that is due. A lead who joined leads on to their account, a merged
 * one to the lead it joined, and a closed one says why; a reader who may not edit leads sees no band.
 *
 *   <LeadBanner lead={lead} onAdd={() => setLogging(true)} />
 */
export function LeadBanner({ lead, onAdd }: LeadBannerProps) {
  const canUpdate = useCanUpdateLead();
  if (lead.status === "closed") return <Closed lead={lead} />;
  if (lead.convertedAccountId) return <Joined accountId={lead.convertedAccountId} />;
  if (!canUpdate || !isOpenLead(lead.status)) return null;
  if (lead.ownerUserId === null) return <NoOwner lead={lead} />;
  return isCallDue(lead, Date.now()) ? <CallDue lead={lead} onAdd={onAdd} /> : null;
}
