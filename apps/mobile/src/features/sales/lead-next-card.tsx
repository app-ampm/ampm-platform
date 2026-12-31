import { View } from "react-native";

import { useStaffAccess } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { Button, cn, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { LeadEnded } from "./lead-ended";
import { LeadNextLines } from "./lead-next-lines";
import { leadNextStep, type LeadNextStepKind } from "./lead-next-step";
import { isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import { useLeadManage } from "./use-lead-manage";

/** An invitation creates the client account, so it needs that key; the server refuses it otherwise. */
const INVITE_PERMISSION = "crm.accounts.create";

export interface LeadNextCardProps {
  readonly lead: LeadView;
  /** Opens the note sheet: what a call is answered with. */
  readonly onAdd: () => void;
  /** Opens the invitation, which turns them into a client. */
  readonly onInvite: () => void;
}

interface StepButtonsProps extends LeadNextCardProps {
  readonly kind: LeadNextStepKind;
  readonly canUpdate: boolean;
  readonly canInvite: boolean;
}

/** Takes the lead on, for whoever is signed in. */
function TakeButton({ lead, fullWidth }: { readonly lead: LeadView; readonly fullWidth: boolean }) {
  const { myUserId, setOwner, assigning } = useLeadManage(lead);
  if (!myUserId) return null;
  return (
    <Button
      fullWidth={fullWidth}
      loading={assigning}
      onPress={() => setOwner(myUserId)}
      testID="lead-banner-take"
    >
      I’ll look after them
    </Button>
  );
}

/** What the step asks for in the dark button, and under it the other way on. */
function StepButtons({ lead, kind, canUpdate, canInvite, onAdd, onInvite }: StepButtonsProps) {
  // Between a phone and a desk the card is as wide as the page, so its buttons stand beside each other.
  const isWide = useLayoutAt("md");
  const fullWidth = useLayoutAt("lg") || !isWide;
  // The call is planned: what may be done before it is the invitation.
  const isInviteFirst = canInvite && (kind === "planned" || !canUpdate);
  const invite = canInvite ? (
    <Button
      key="invite"
      variant={isInviteFirst ? "primary" : "secondary"}
      fullWidth={fullWidth}
      onPress={onInvite}
      testID="lead-invite-open"
    >
      Invite to subscribe
    </Button>
  ) : null;
  const note = (
    <Button
      key="note"
      variant={isInviteFirst ? "secondary" : "primary"}
      fullWidth={fullWidth}
      onPress={onAdd}
      testID="lead-banner-note"
    >
      {kind === "due" || kind === "first" ? "Add how it went" : "Add a note"}
    </Button>
  );
  const take = <TakeButton key="take" lead={lead} fullWidth={fullWidth} />;
  const own = canUpdate ? (kind === "owner" ? take : note) : null;
  return (
    <View className={cn("gap-2.5 pt-2", !fullWidth && "flex-row flex-wrap")}>
      {isInviteFirst ? [invite, own] : [own, invite]}
    </View>
  );
}

/**
 * The one thing a lead needs now (ALead), on ivory near the top of its page: someone to look after it, the call that is
 * due or planned, or a plan; with the button for it, and the invitation for whoever may open accounts. Who only reads
 * leads sees the next step in words. A lead that has joined or closed says so instead.
 *
 *   <LeadNextCard lead={lead} onAdd={() => setLogging(true)} onInvite={() => setInviting(true)} />
 */
export function LeadNextCard(props: LeadNextCardProps) {
  const { lead } = props;
  const canUpdate = useCanUpdateLead();
  const canInvite = useStaffAccess().holds(INVITE_PERMISSION);
  const now = new Date();
  if (!isOpenLead(lead.status)) return <LeadEnded lead={lead} />;
  if (!canUpdate && !canInvite) {
    return (
      <Panel title="Next step" testID="lead-next">
        <View className="gap-0.5">
          <LeadNextLines lead={lead} now={now.getTime()} className="text-md" />
        </View>
      </Panel>
    );
  }
  const { kind, title, words } = leadNextStep(lead, now);
  return (
    <Panel tone="ivory" title={title} testID="lead-banner">
      <Text className="text-md">{words}</Text>
      <StepButtons {...props} kind={kind} canUpdate={canUpdate} canInvite={canInvite} />
    </Panel>
  );
}
