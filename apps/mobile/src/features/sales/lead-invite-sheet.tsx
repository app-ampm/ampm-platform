import { useState } from "react";

import { useConvertLead, useLeadDemo } from "@ampm/api-client";
import {
  formatPhone,
  isAppError,
  type LeadConvertRequest,
  type LeadConvertResponse,
  type LeadView,
} from "@ampm/core";
import { Button, Callout, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { CoupleFields } from "@/components/couple-fields";

import {
  buildConvertRequest,
  convertCoupleHint,
  EMPTY_COUPLE,
  type ConvertCoupleDraft,
} from "./lead-convert.form";
import { LeadInviteEmail } from "./lead-invite-email";
import { useCanUpdateLead } from "./use-can-update-lead";

// A 409 is either a lead someone converted first or an email that already belongs to an AMPM user
// (the API refuses both), so the message names both rather than guess.
const CONFLICT_REASON = "They joined already, or this email already has an AMPM account.";

/** How the new client gets in: their demo carried over, or the invitation's fate. */
function convertedTitle(result: LeadConvertResponse): string {
  if (result.demoCarriedOver) return "Client account created, and the demo carries over";
  return result.inviteQueued
    ? "Client account created, invitation sent"
    : "Client account created, invitation not sent yet";
}

/** Creates the client account and says how it went, or why it failed. */
function useConvertWithToast(leadId: string, onDone: () => void) {
  const toast = useToast();
  const convert = useConvertLead(leadId);
  const run = (body: LeadConvertRequest): void =>
    convert.mutate(body, {
      onSuccess: (result) => {
        toast.show({ title: convertedTitle(result), tone: "success" });
        onDone();
      },
      onError: (error) =>
        toast.show({
          title: "Could not create the client account",
          description: isAppError(error) && error.code === "conflict" ? CONFLICT_REASON : undefined,
          tone: "danger",
        }),
    });
  return { run, isPending: convert.isPending };
}

/**
 * What the invitation will do: with an open demo they keep their sign-in and saved hotels (D-208), so
 * nothing is sent; otherwise the lead's email is invited.
 */
function useConvertCopy(leadId: string, email: string): { lead: string; action: string } {
  const demo = useLeadDemo(leadId).data?.demo;
  if (demo?.status === "active") {
    return {
      lead: `Turns the demo into the client account. They keep signing in with ${demo.phone ? formatPhone(demo.phone) : email} and keep the hotels they saved; no invitation is sent.`,
      action: "Create the client account",
    };
  }
  return {
    lead: `Creates the client account and invites ${email} to sign in.`,
    action: "Create account and invite",
  };
}

interface ConvertProps {
  readonly leadId: string;
  readonly email: string;
  /** Opens the email correction; absent for a role that cannot edit the lead. */
  readonly onChangeEmail?: (() => void) | undefined;
  readonly onDone: () => void;
}

/**
 * Creates the client account and invites the lead's email, or carries an open demo over. The couple (bride
 * and groom with their fathers), when Sales knows them, goes with it, and both names name the new client.
 */
function ConvertAction({ leadId, email, onChangeEmail, onDone }: ConvertProps) {
  const [couple, setCouple] = useState<ConvertCoupleDraft>(EMPTY_COUPLE);
  const convert = useConvertWithToast(leadId, onDone);
  const copy = useConvertCopy(leadId, email);
  return (
    <Stack gap={3.5}>
      <Text>{copy.lead}</Text>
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
        testID="lead-invite-send"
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

/** The email first: without one nobody can be invited, and an editor may correct it before sending. */
function InviteBody({ lead, onDone }: { readonly lead: LeadView; readonly onDone: () => void }) {
  const canUpdateLead = useCanUpdateLead();
  const [isEditingEmail, setEditingEmail] = useState(false);
  if (!lead.email) {
    return canUpdateLead ? (
      <LeadInviteEmail leadId={lead.id} />
    ) : (
      <Callout kind="warning" title="Add an email before inviting them">
        Sales adds the couple’s email here.
      </Callout>
    );
  }
  if (isEditingEmail) {
    const done = (): void => setEditingEmail(false);
    return <LeadInviteEmail leadId={lead.id} currentEmail={lead.email} onDone={done} />;
  }
  const changeEmail = canUpdateLead ? () => setEditingEmail(true) : undefined;
  return (
    <ConvertAction
      leadId={lead.id}
      email={lead.email}
      onChangeEmail={changeEmail}
      onDone={onDone}
    />
  );
}

export interface LeadInviteSheetProps {
  readonly lead: LeadView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * "Invite to subscribe" (Admin-Lead): turns the lead into a client account and invites its contact to sign
 * in, where hotel discovery opens. It closes once the account exists.
 *
 *   <LeadInviteSheet lead={lead} open={isInviting} onClose={() => setInviting(false)} />
 */
export function LeadInviteSheet({ lead, open, onClose }: LeadInviteSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Invite to subscribe" testID="lead-invite">
      {open ? <InviteBody lead={lead} onDone={onClose} /> : null}
    </Sheet>
  );
}
