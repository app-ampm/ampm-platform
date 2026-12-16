import { useState } from "react";

import { useConvertLead, useLeadDemo } from "@ampm/api-client";
import {
  isAppError,
  type LeadConvertRequest,
  type LeadConvertResponse,
  type LeadView,
} from "@ampm/core";
import { Button, Callout, Card, Stack, Text, useToast } from "@ampm/ui";

import { CoupleFields } from "@/components/couple-fields";

import {
  buildConvertRequest,
  convertCoupleHint,
  EMPTY_COUPLE,
  type ConvertCoupleDraft,
} from "./lead-convert.form";
import { LeadInviteEmail } from "./lead-invite-email";
import { useCanUpdateLead } from "./use-can-update-lead";

interface ConvertProps {
  readonly leadId: string;
  readonly email: string;
  /** Opens the email correction; absent for a role that cannot edit the lead. */
  readonly onChangeEmail?: (() => void) | undefined;
}

// A 409 is either a lead someone converted first or an email that already belongs to an AMPM user
// (the API refuses both), so the message names both rather than guess.
const CONFLICT_REASON = "It was converted already, or this email already has an AMPM account.";

/** How the converted contact reaches the portal: their demo carried over, or the invite's fate. */
function convertedTitle(result: LeadConvertResponse): string {
  if (result.demoCarriedOver) return "Converted — the demo carries over";
  return result.inviteQueued ? "Converted — invite sent" : "Converted — invite pending";
}

/** Runs the convert and says how it went: the demo carried over, the invite sent or pending, or why it failed. */
function useConvertWithToast(leadId: string) {
  const toast = useToast();
  const convert = useConvertLead(leadId);
  const run = (body: LeadConvertRequest): void =>
    convert.mutate(body, {
      onSuccess: (result) =>
        toast.show({
          title: convertedTitle(result),
          tone: "success",
        }),
      onError: (error) =>
        toast.show({
          title: "Could not convert the lead",
          description: isAppError(error) && error.code === "conflict" ? CONFLICT_REASON : undefined,
          tone: "danger",
        }),
    });
  return { run, isPending: convert.isPending };
}

/**
 * What Convert will do: with a live demo the prospect keeps their login and saved hotels (D-208), so
 * nothing is sent; otherwise the lead's email is invited to the portal.
 */
function useConvertCopy(leadId: string, email: string): { lead: string; action: string } {
  const demo = useLeadDemo(leadId).data?.demo;
  if (demo?.status === "active") {
    return {
      lead: `Turns the demo into the client account. They keep signing in with ${demo.phone} and keep the hotels they saved; no invitation is sent.`,
      action: "Create the client account",
    };
  }
  return {
    lead: `Creates the client account and invites ${email} to the client portal.`,
    action: "Create account and invite",
  };
}

/**
 * The screen's one gold action: convert creates the client account and invites the lead's email, or
 * carries a live demo over. The couple (bride and groom with their fathers), when Sales knows them, goes
 * with it, and both names name the new client after the couple.
 */
function ConvertAction({ leadId, email, onChangeEmail }: ConvertProps) {
  const [couple, setCouple] = useState<ConvertCoupleDraft>(EMPTY_COUPLE);
  const convert = useConvertWithToast(leadId);
  const copy = useConvertCopy(leadId, email);
  return (
    <Stack gap={3.5}>
      <Text variant="bodySmall">{copy.lead}</Text>
      <CoupleFields
        couple={couple}
        onChange={(next) => setCouple((prev) => ({ ...prev, ...next }))}
        hint={convertCoupleHint(couple)}
        disabled={convert.isPending}
        testIDPrefix="convert"
      />
      <Button
        fullWidth
        loading={convert.isPending}
        onPress={() => convert.run(buildConvertRequest(email, couple))}
      >
        {copy.action}
      </Button>
      {onChangeEmail ? (
        <Button variant="secondary" fullWidth disabled={convert.isPending} onPress={onChangeEmail}>
          Change email
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * Convert when it can happen; otherwise why not (already converted, closed). Without an email the lead
 * cannot be invited, so an editor adds one here; an editor can also correct it before converting.
 */
function InviteBody({ lead }: { readonly lead: LeadView }) {
  const canUpdateLead = useCanUpdateLead();
  const [isEditingEmail, setEditingEmail] = useState(false);
  if (lead.convertedAccountId) {
    return <Callout kind="success" title="Converted to a client account" blur={false} />;
  }
  if (lead.status === "converted" || lead.status === "closed") {
    return (
      <Callout kind="info" title={`This lead is ${lead.status}`} blur={false}>
        {lead.closedReason ?? undefined}
      </Callout>
    );
  }
  if (!lead.email) {
    return canUpdateLead ? (
      <LeadInviteEmail leadId={lead.id} />
    ) : (
      <Callout kind="warning" title="Add an email before converting this lead" blur={false}>
        Sales adds the couple's email here.
      </Callout>
    );
  }
  if (isEditingEmail) {
    const done = (): void => setEditingEmail(false);
    return <LeadInviteEmail leadId={lead.id} currentEmail={lead.email} onDone={done} />;
  }
  const changeEmail = canUpdateLead ? () => setEditingEmail(true) : undefined;
  return <ConvertAction leadId={lead.id} email={lead.email} onChangeEmail={changeEmail} />;
}

/**
 * The invitation panel of T3: turns the lead into a client account and invites its contact to the
 * portal, where hotel discovery opens. Nested notices pass `blur={false}`: only this card blurs.
 *
 *   <LeadInviteCard lead={lead} />
 */
export function LeadInviteCard({ lead }: { readonly lead: LeadView }) {
  return (
    <Card className="md:p-6" testID="lead-invite">
      <Stack gap={3.5}>
        <Text variant="subheading">Invite to hotel discovery</Text>
        <InviteBody lead={lead} />
      </Stack>
    </Card>
  );
}
