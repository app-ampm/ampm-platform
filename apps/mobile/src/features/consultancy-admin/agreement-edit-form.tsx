import { useState } from "react";

import { useUpdateServiceAgreement } from "@ampm/api-client";
import { rupeesFromMinor, type ServiceAgreementStaffView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { agreementTerms, AgreementTermsFields, type AgreementTermsDraft } from "./agreement-fields";
import { EditForm } from "./edit-record";
import { useFailureToast } from "./use-failure-toast";

function useAgreementEdit(
  agreement: ServiceAgreementStaffView,
  enquiryId: string | null,
  onDone: () => void,
) {
  const toast = useToast();
  const fail = useFailureToast();
  const update = useUpdateServiceAgreement(agreement.id, enquiryId);
  const [draft, setDraft] = useState<AgreementTermsDraft>({
    scope: agreement.scopeText,
    fee: rupeesFromMinor(agreement.fee.minor),
    feeStructure: agreement.feeStructure,
    terms: agreement.termsVersion ?? "",
  });
  const terms = agreementTerms(draft);
  const save = (): void => {
    if (terms === null || update.isPending) return;
    update.mutate(terms, {
      onSuccess: () => {
        toast.show({ title: "Agreement saved", tone: "success" });
        onDone();
      },
      onError: fail("Could not save the agreement"),
    });
  };
  const set = (patch: Partial<AgreementTermsDraft>): void =>
    setDraft((prev) => ({ ...prev, ...patch }));
  return { draft, set, isReady: terms !== null, save, isSaving: update.isPending };
}

/** A draft agreement's terms, before the client sees them; the service it is for stays as chosen. */
export function AgreementEditForm({
  agreement,
  enquiryId,
  onDone,
}: {
  readonly agreement: ServiceAgreementStaffView;
  readonly enquiryId: string | null;
  readonly onDone: () => void;
}) {
  const { draft, set, isReady, save, isSaving } = useAgreementEdit(agreement, enquiryId, onDone);
  return (
    <EditForm ready={isReady} pending={isSaving} onSubmit={save} onCancel={onDone}>
      <AgreementTermsFields draft={draft} set={set} pending={isSaving} />
    </EditForm>
  );
}
