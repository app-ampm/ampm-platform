import type { ServiceAgreementUpdateRequest } from "@ampm/core";

import { moneyToDecimal } from "./service-agreements.money.js";
import type { AgreementRow, AgreementTermsPatch } from "./service-agreements.repository.js";

/** The terms an edit can change, as they stand. */
export type AgreementTerms = Pick<
  AgreementRow,
  "scopeText" | "feeAmount" | "feeStructure" | "termsVersion"
>;

/** The terms before and after an edit, for the audit: the fee is what the client pays (CLIENT class). */
export function termsAuditImage(current: AgreementTerms, patch: AgreementTermsPatch) {
  const image = (terms: AgreementTerms) => ({
    scopeText: terms.scopeText,
    fee: terms.feeAmount.toString(),
    feeStructure: terms.feeStructure,
    termsVersion: terms.termsVersion,
  });
  const { scopeText, feeAmount, feeStructure, termsVersion } = current;
  const before = { scopeText, feeAmount, feeStructure, termsVersion };
  return { before: image(before), after: image({ ...before, ...patch }) };
}

/** The defined fields of a terms update, so an omitted field is left untouched. */
export function buildTermsPatch(request: ServiceAgreementUpdateRequest): AgreementTermsPatch {
  const patch: {
    scopeText?: AgreementTermsPatch["scopeText"];
    feeAmount?: AgreementTermsPatch["feeAmount"];
    feeStructure?: AgreementTermsPatch["feeStructure"];
    termsVersion?: AgreementTermsPatch["termsVersion"];
  } = {};
  if (request.scopeText !== undefined) patch.scopeText = request.scopeText;
  if (request.fee !== undefined) patch.feeAmount = moneyToDecimal(request.fee);
  if (request.feeStructure !== undefined) patch.feeStructure = request.feeStructure;
  if (request.termsVersion !== undefined) patch.termsVersion = request.termsVersion;
  return patch;
}
