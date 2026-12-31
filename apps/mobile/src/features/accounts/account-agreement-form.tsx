import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useCreateServiceAgreement, useServiceTypes, useStaffAccess } from "@ampm/api-client";
import type { ServiceAgreementCreateRequest } from "@ampm/core";
import { Button, FormArea, Row, Section, Select, Skeleton, Text, useToast } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { agreementTerms, type AgreementTermsDraft } from "../consultancy-admin/agreement-fields";
import {
  errorMessage,
  FEE_STRUCTURE_OPTIONS,
  textError,
} from "../consultancy-admin/consultancy-admin.form";
import { AmountInput, FormInput } from "../consultancy-admin/consultancy-admin.form-widgets";

interface AgreementDraft extends AgreementTermsDraft {
  readonly serviceTypeId: string | null;
}

const EMPTY: AgreementDraft = {
  serviceTypeId: null,
  scope: "",
  fee: "",
  feeStructure: null,
  terms: "",
};

/** What the API is sent, with no enquiry (D-240); null until the service and every required term is given. */
function agreementRequest(
  { serviceTypeId, ...draft }: AgreementDraft,
  accountId: string,
): ServiceAgreementCreateRequest | null {
  const terms = agreementTerms(draft);
  if (serviceTypeId === null || terms === null) return null;
  return { accountId, serviceTypeId, hotelEnquiryId: null, ...terms };
}

function useAgreementForm({ accountId, onDone }: AccountAgreementFormProps) {
  const toast = useToast();
  const create = useCreateServiceAgreement(null);
  const [draft, setDraft] = useState(EMPTY);
  const request = agreementRequest(draft, accountId);
  const submit = (): void => {
    if (request === null || create.isPending) return;
    create.mutate(request, {
      onSuccess: () => {
        toast.show({ title: "Agreement drafted", tone: "success" });
        onDone();
      },
      onError: (error) =>
        toast.show({ title: errorMessage(error, "Could not draft the agreement"), tone: "danger" }),
    });
  };
  const set = (patch: Partial<AgreementDraft>): void => setDraft((prev) => ({ ...prev, ...patch }));
  return { draft, set, isReady: request !== null, isPending: create.isPending, submit };
}

type AgreementForm = ReturnType<typeof useAgreementForm>;

/** Two fields beside each other from 768 (AAgreement), one under the other on a phone. */
function Pair({ children }: { readonly children: readonly [ReactNode, ReactNode] }) {
  return (
    <View className="gap-6 md:flex-row">
      <View className="md:min-w-0 md:flex-1">{children[0]}</View>
      <View className="md:min-w-0 md:flex-1">{children[1]}</View>
    </View>
  );
}

/**
 * The services an agreement may be for, from the catalogue: every one, or the hotel ones only for a reader whose role
 * drafts no other (the Hotel team).
 */
function ServiceSelect({ draft, set, isPending }: AgreementForm) {
  const services = useServiceTypes();
  const draftsAnyService = useStaffAccess().can("crm.service_agreements.create");
  if (services.isPending) {
    return <Skeleton className="h-20 w-full rounded-md" testID="service-types-loading" />;
  }
  const items = (services.data?.items ?? []).filter(
    ({ category }) => draftsAnyService || category === "hotel_assistance",
  );
  return (
    <Select
      label="What we’ll do"
      required
      value={draft.serviceTypeId}
      options={items.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={(serviceTypeId) => set({ serviceTypeId })}
      placeholder="Choose a service"
      disabled={isPending || items.length === 0}
      errorText={services.isError ? "Could not load the service catalogue." : undefined}
      helpText={items.length === 0 ? "No service types are configured yet." : undefined}
      testID="agreement-service"
    />
  );
}

/** How the fee is charged: chosen on purpose, never already chosen. */
function StructureSelect({ draft, set, isPending }: AgreementForm) {
  return (
    <Select
      label="How it’s charged"
      required
      value={draft.feeStructure}
      options={FEE_STRUCTURE_OPTIONS}
      onChange={(feeStructure) => set({ feeStructure })}
      placeholder="Choose one"
      disabled={isPending}
      testID="agreement-fee-structure"
    />
  );
}

/** What the client pays for it: typed each time, never filled in. */
function FeeInput({ draft, set }: AgreementForm) {
  return (
    <AmountInput
      label="Fee, in rupees"
      field="fee"
      required
      value={draft.fee}
      onChangeText={(fee) => set({ fee })}
      helpText="What the client pays. You type this each time. The app never fills it in."
      testID="agreement-fee"
    />
  );
}

function AgreementFields(form: AgreementForm) {
  const { draft, set } = form;
  return (
    <>
      <Pair>
        <ServiceSelect {...form} />
        <StructureSelect {...form} />
      </Pair>
      <FormInput
        label="In plain words"
        required
        multiline
        value={draft.scope}
        onChangeText={(scope) => set({ scope })}
        placeholder="e.g. We negotiate rooms, food and venue rental for your dates"
        error={textError(draft.scope, "Describe the scope of the service")}
        testID="agreement-scope"
      />
      <Pair>
        <FeeInput {...form} />
        <FormInput
          label="Version of the terms"
          value={draft.terms}
          onChangeText={(terms) => set({ terms })}
          placeholder="e.g. 2026-11"
          autoCapitalize="none"
          helpText="Optional"
          testID="agreement-terms"
        />
      </Pair>
    </>
  );
}

/** What happens to it next, beside nothing the client could mistake for the agreement itself. */
function WhatHappensNext() {
  return (
    <>
      <NotePanel
        icon="eye"
        title="What they’ll see"
        text="Your words and the fee, once you send it. They accept in the app, under Your plan, and nothing starts until they do."
      />
      <NotePanel
        icon="lock"
        title="After you send it"
        text="The words and the fee can’t change. To change them, write a new one."
      />
    </>
  );
}

export interface AccountAgreementFormProps {
  readonly accountId: string;
  readonly onDone: () => void;
  /** Something else on the page has the gold button (a payment to record). */
  readonly isQuiet?: boolean | undefined;
}

/**
 * A new paid-service agreement, straight from the client's page (AAgreement; TW-15, D-240): the service, what it
 * covers in plain words, the fee the client pays and how. It starts as a draft: the fee is typed, never filled in,
 * and nothing reaches the client until somebody sends it from its row. The fee is a client amount: no figure of ours
 * is typed here.
 *
 *   <AccountAgreementForm accountId={id} onDone={close} />
 */
export function AccountAgreementForm(props: AccountAgreementFormProps) {
  const form = useAgreementForm(props);
  return (
    <Section
      title="New agreement"
      lead="It starts as a draft. Send it to the client from its row when it’s ready."
      testID="agreement-create-form"
    >
      <FormArea gap={6}>
        <AgreementFields {...form} />
        <Row gap={3} wrap>
          <Button
            variant={props.isQuiet ? "secondary" : "primary"}
            size="lg"
            loading={form.isPending}
            disabled={!form.isReady}
            onPress={form.submit}
          >
            Draft agreement
          </Button>
          <Button variant="secondary" size="lg" disabled={form.isPending} onPress={props.onDone}>
            Cancel
          </Button>
        </Row>
        {form.isReady ? null : (
          <Text tone="muted" className="text-sm">
            Choose the service and how it’s charged, then write the words and the fee.
          </Text>
        )}
      </FormArea>
      <WhatHappensNext />
    </Section>
  );
}
