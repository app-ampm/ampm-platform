import { useState } from "react";

import { useCreateServiceAgreement, useServiceTypes, useStaffAccess } from "@ampm/api-client";
import type { ServiceAgreementCreateRequest } from "@ampm/core";
import { Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { agreementTerms, AgreementTermsFields, type AgreementTermsDraft } from "./agreement-fields";
import { errorMessage } from "./consultancy-admin.form";
import { ChoiceChips, FormCard } from "./consultancy-admin.form-widgets";

interface AgreementDraft extends AgreementTermsDraft {
  readonly serviceTypeId: string | null;
}

const EMPTY_DRAFT: AgreementDraft = {
  serviceTypeId: null,
  scope: "",
  fee: "",
  feeStructure: null,
  terms: "",
};

/** The create request when the service, scope, fee and fee structure are all given, else null. */
function agreementRequest(
  draft: AgreementDraft,
  enquiryId: string | null,
  accountId: string,
): ServiceAgreementCreateRequest | null {
  const terms = agreementTerms(draft);
  if (draft.serviceTypeId === null || terms === null) return null;
  return { accountId, serviceTypeId: draft.serviceTypeId, hotelEnquiryId: enquiryId, ...terms };
}

function useAgreementForm(enquiryId: string | null, accountId: string, onDone: () => void) {
  const toast = useToast();
  const create = useCreateServiceAgreement(enquiryId);
  const [draft, setDraft] = useState<AgreementDraft>(EMPTY_DRAFT);
  const request = agreementRequest(draft, enquiryId, accountId);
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
  return { draft, set, ready: request !== null, pending: create.isPending, submit };
}

/**
 * Staff drafts a paid-service agreement (SA/SM; HT for hotel services), from a hotel enquiry or straight
 * from the client's account (TW-15, D-240). The service type comes from the catalogue
 * (`/crm/service-types`): from an enquiry only hotel-assistance services, which the agreement links back
 * to through `hotelEnquiryId`; from the account every service the reader may draft for, with no enquiry. It
 * starts `draft` (the fee is entered, never defaulted).
 * The fee is what the client pays, a client amount: no internal figure is typed here.
 */
export function AgreementCreateForm({
  enquiryId,
  accountId,
  onDone,
}: {
  /** The hotel enquiry it is for; null to draft one from the account (D-240). */
  readonly enquiryId: string | null;
  readonly accountId: string;
  readonly onDone: () => void;
}) {
  const { draft, set, ready, pending, submit } = useAgreementForm(enquiryId, accountId, onDone);
  const draftsAnyService = useStaffAccess().can("crm.service_agreements.create");
  return (
    <FormCard
      title="New service agreement"
      description="It starts as a draft; send it to the client from its card."
      submitLabel="Draft agreement"
      ready={ready}
      pending={pending}
      onSubmit={submit}
      onCancel={onDone}
      testID="agreement-create-form"
    >
      <ServiceTypePicker
        hotelOnly={enquiryId !== null || !draftsAnyService}
        selected={draft.serviceTypeId}
        onSelect={(serviceTypeId) => set({ serviceTypeId })}
        disabled={pending}
      />
      <AgreementTermsFields draft={draft} set={set} pending={pending} />
    </FormCard>
  );
}

/** The service label over a loading skeleton, a failed load, or an empty catalogue. */
function ServiceTypesState({
  pending,
  failed,
}: {
  readonly pending: boolean;
  readonly failed: boolean;
}) {
  return (
    <Stack gap={2}>
      <Text variant="label" tone="body">
        Service
      </Text>
      {pending ? (
        <Skeleton shape="text" className="h-10 w-full" testID="service-types-loading" />
      ) : (
        <Text variant="bodySmall" tone={failed ? "alert" : "muted"}>
          {failed
            ? "Could not load the service catalogue."
            : "No service types are configured yet."}
        </Text>
      )}
    </Stack>
  );
}

/** The service choice, populated from the catalogue: a loading skeleton, an error line, then the options. */
function ServiceTypePicker({
  hotelOnly,
  selected,
  onSelect,
  disabled,
}: {
  /** From an enquiry, since only hotel services can point at one, or for the Hotel team. */
  readonly hotelOnly: boolean;
  readonly selected: string | null;
  readonly onSelect: (value: string) => void;
  readonly disabled: boolean;
}) {
  const query = useServiceTypes();
  const types = (query.data?.items ?? []).filter(
    (type) => !hotelOnly || type.category === "hotel_assistance",
  );
  if (query.isPending || query.isError || types.length === 0) {
    return <ServiceTypesState pending={query.isPending} failed={query.isError} />;
  }
  return (
    <ChoiceChips
      label="Service"
      required
      options={types.map((type) => ({ value: type.id, label: type.name }))}
      selected={selected}
      onSelect={onSelect}
      disabled={disabled}
      testID="agreement-service"
    />
  );
}
