import type { ServiceFeeStructure } from "@ampm/core";

import { FEE_STRUCTURE_OPTIONS, moneyFromRupees, textError } from "./consultancy-admin.form";
import { AmountInput, ChoiceChips, FormInput } from "./consultancy-admin.form-widgets";

/** An agreement's terms as its form holds them. */
export interface AgreementTermsDraft {
  readonly scope: string;
  readonly fee: string;
  readonly feeStructure: ServiceFeeStructure | null;
  readonly terms: string;
}

/** What the API is sent for them, or null until the scope, the fee and its structure are given. */
export function agreementTerms(draft: AgreementTermsDraft) {
  const fee = moneyFromRupees(draft.fee);
  const scopeText = draft.scope.trim();
  if (scopeText.length === 0 || fee === null || draft.feeStructure === null) return null;
  return {
    scopeText,
    fee,
    feeStructure: draft.feeStructure,
    termsVersion: draft.terms.trim() || null,
  };
}

export interface AgreementTermsFieldsProps {
  readonly draft: AgreementTermsDraft;
  readonly set: (patch: Partial<AgreementTermsDraft>) => void;
  readonly pending: boolean;
}

/** What the service covers, the fee the client pays for it and how, and the version of the terms. */
export function AgreementTermsFields(props: AgreementTermsFieldsProps) {
  return (
    <>
      <ScopeAndFeeFields {...props} />
      <StructureAndTermsFields {...props} />
    </>
  );
}

/** What the service covers and the fee the client pays for it (a client amount). */
function ScopeAndFeeFields({ draft, set }: AgreementTermsFieldsProps) {
  return (
    <>
      <FormInput
        label="Scope"
        required
        multiline
        testID="agreement-scope"
        value={draft.scope}
        onChangeText={(scope) => set({ scope })}
        placeholder="e.g. Rate negotiation and booking coordination"
        error={textError(draft.scope, "Describe the scope of the service")}
      />
      <AmountInput
        label="Fee"
        field="fee"
        required
        testID="agreement-fee"
        value={draft.fee}
        onChangeText={(fee) => set({ fee })}
        placeholder="e.g. 25000"
        helpText="What the client pays for this service"
      />
    </>
  );
}

/** How the fee is charged (chosen on purpose, never defaulted) and the optional terms version. */
function StructureAndTermsFields({ draft, set, pending }: AgreementTermsFieldsProps) {
  return (
    <>
      <ChoiceChips
        label="Fee structure"
        required
        options={FEE_STRUCTURE_OPTIONS}
        selected={draft.feeStructure}
        onSelect={(feeStructure) => set({ feeStructure })}
        disabled={pending}
        testID="agreement-fee-structure"
      />
      <FormInput
        label="Terms version"
        testID="agreement-terms"
        value={draft.terms}
        onChangeText={(terms) => set({ terms })}
        placeholder="e.g. 2026-11"
        autoCapitalize="none"
        helpText="Optional"
      />
    </>
  );
}
