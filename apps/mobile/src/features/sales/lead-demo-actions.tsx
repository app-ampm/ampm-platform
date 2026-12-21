import { useState } from "react";

import { useGrantLeadDemo, useRevokeLeadDemo } from "@ampm/api-client";
import { indianPhone, isAppError, type LeadDemoView } from "@ampm/core";
import { Button, ConfirmSheet, Input, Stack, Text, useToast } from "@ampm/ui";

/** Shows a refusal's own message (a live demo, a mobile in use) or a plain fallback. */
function useFailureToast() {
  const toast = useToast();
  return (fallback: string) =>
    (error: Error): void => {
      toast.show({ title: isAppError(error) ? error.message : fallback, tone: "danger" });
    };
}

/** The mobile field and the grant that validates it before it goes to the server. */
function useGrantForm(leadId: string, initialPhone: string) {
  const toast = useToast();
  const failed = useFailureToast();
  const grant = useGrantLeadDemo(leadId);
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState<string | undefined>(undefined);
  const onChange = (value: string): void => {
    setPhone(value);
    setError(undefined);
  };
  const onGrant = (): void => {
    const parsed = indianPhone.safeParse(phone);
    if (!parsed.success) {
      setError("Enter the prospect's mobile number");
      return;
    }
    grant.mutate(
      { phone: parsed.data },
      {
        onSuccess: () => toast.show({ title: "Demo granted", tone: "success" }),
        onError: failed("Could not grant the demo"),
      },
    );
  };
  return { phone, error, onChange, onGrant, isPending: grant.isPending };
}

interface LeadDemoGrantProps {
  readonly leadId: string;
  /** The mobile to start from: the revoked demo's, else the lead's own. */
  readonly initialPhone: string;
  /** Whether the lead has an email, where the link to the demo goes (D-250). */
  readonly hasEmail: boolean;
  /** Whether a demo was granted before and revoked: the action then reads "Grant again". */
  readonly isRegrant: boolean;
}

/**
 * Grant a lead's demo (TW-11, `crm.accounts.create`, which the server enforces). The prospect signs in
 * to the demo with a code sent to this mobile (AUTH-06), so it starts from the lead's number and Sales
 * may change it first.
 *
 *   <LeadDemoGrant leadId={lead.id} initialPhone={lead.phone ?? ""} hasEmail isRegrant={false} />
 */
export function LeadDemoGrant({ leadId, initialPhone, hasEmail, isRegrant }: LeadDemoGrantProps) {
  const form = useGrantForm(leadId, initialPhone);
  return (
    <Stack gap={3.5}>
      <Text variant="bodySmall">
        The prospect signs in to the demo with a code sent to this mobile. The demo has no end date.{" "}
        {hasEmail
          ? "AMPM emails them the link to it."
          : "This lead has no email, so send them the link yourself."}
      </Text>
      <Input
        label="Prospect's mobile"
        value={form.phone}
        onChangeText={form.onChange}
        keyboardType="phone-pad"
        autoComplete="off"
        maxLength={20}
        errorText={form.error}
        testID="lead-demo-phone"
      />
      <Button loading={form.isPending} onPress={form.onGrant} testID="lead-demo-grant">
        {isRegrant ? "Grant demo again" : "Grant demo"}
      </Button>
    </Stack>
  );
}

/**
 * Revoke a live demo (`crm.accounts.update`): the prospect is signed out at once, after a confirm.
 *
 *   <LeadDemoRevoke leadId={lead.id} demo={demo} />
 */
export function LeadDemoRevoke({ leadId, demo }: { leadId: string; demo: LeadDemoView }) {
  const toast = useToast();
  const failed = useFailureToast();
  const revoke = useRevokeLeadDemo(leadId);
  const [open, setOpen] = useState(false);
  const onConfirm = (): void =>
    revoke.mutate(undefined, {
      onSuccess: () => {
        setOpen(false);
        toast.show({ title: "Demo revoked", tone: "success" });
      },
      onError: failed("Could not revoke the demo"),
    });
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)} testID="lead-demo-revoke">
        Revoke demo
      </Button>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Revoke this demo?"
        description={`${demo.phone ?? "The prospect"} is signed out and can no longer open the demo. You can grant it again later.`}
        confirmLabel="Revoke demo"
        destructive
        loading={revoke.isPending}
        onConfirm={onConfirm}
        testID="lead-demo-revoke-confirm"
      />
    </>
  );
}
