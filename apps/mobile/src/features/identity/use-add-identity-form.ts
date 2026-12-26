import { useAddIdentity } from "@ampm/api-client";
import {
  checkIdentityDraft,
  EMPTY_IDENTITY_DRAFT,
  indiaDay,
  type Household,
  type IdentityDraft,
  type IdentityDraftField,
} from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

import { chosenFileProblem } from "@/features/files/file-look";
import { isAboutTheFile } from "@/features/files/send-file-form";
import { useChooseFile } from "@/features/files/use-choose-file";
import { uploadRefusalMessage } from "@/features/hotels-admin/document-upload.form";
import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { guestName } from "@/features/guests/guests.format";

export interface AddIdentityTarget {
  readonly household: Household;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export interface HandedDraft extends IdentityDraft {
  /** Whose it is; empty until somebody is chosen. */
  readonly guestId: string;
  readonly file: PickedFile | null;
  /** What the server said against the file; gone once anything is changed. */
  readonly refusal: string | null;
}

type Field = IdentityDraftField | "guestId" | "file";
export type HandedErrors = Readonly<Record<Field, string | undefined>>;

export const HANDED_LABELS: Readonly<Record<Field, string>> = {
  guestId: "Whose it is",
  kind: "What it is",
  otherName: "What it is called",
  reference: "Last four of its number",
  issuingCountry: "Country it is from",
  expiresOn: "Valid until",
  file: "The picture or PDF",
  hasConsent: "They agree that AMPM keeps it",
};

const ORDER = Object.keys(HANDED_LABELS) as Field[];
const TYPES = ["identity"] as const;

const draftOf = (guestId: string): HandedDraft => ({
  ...EMPTY_IDENTITY_DRAFT,
  ...{ guestId, file: null, refusal: null },
});

function fileProblem({ file, refusal }: HandedDraft): string | undefined {
  if (!file) return "Choose a picture or a PDF of it";
  return refusal ?? chosenFileProblem("identity", file) ?? undefined;
}

/** What is sent, and what is wrong with it: each field's first fault, in words. */
export function readHanded(draft: HandedDraft) {
  const { document, faults } = checkIdentityDraft(draft, indiaDay(new Date()));
  const errors: HandedErrors = {
    ...{ kind: faults.kind, otherName: faults.otherName, reference: faults.reference },
    ...{ issuingCountry: faults.issuingCountry, expiresOn: faults.expiresOn },
    ...{ hasConsent: faults.hasConsent, file: fileProblem(draft) },
    guestId: draft.guestId === "" ? "Choose whose it is" : undefined,
  };
  return { document, errors };
}

const NO_ERRORS = Object.fromEntries(ORDER.map((key) => [key, undefined])) as HandedErrors;

/**
 * The state, the checks and the sending of an identity document a guest handed the team. What the server says against the
 * file is read under it, and the sheet stays open.
 *
 *   const form = useAddIdentityForm({ household, isOpen, onClose });
 */
export function useAddIdentityForm({ household, isOpen, onClose }: AddIdentityTarget) {
  const [first, ...others] = household.guests;
  const only = first && others.length === 0 ? first.id : "";
  const sheet = useSheetDraft<string, HandedDraft>(isOpen, only, draftOf);
  const { draft, showErrors, setShowErrors } = sheet;
  const patch = (next: Partial<HandedDraft>): void => sheet.patch({ refusal: null, ...next });
  const add = useAddIdentity(household.projectId, household.id);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(HANDED_LABELS, ORDER);
  const pick = useChooseFile(TYPES);
  const choose = async (): Promise<void> => {
    const file = await pick();
    if (file) patch({ file });
  };
  const refused = (error: Error): boolean => {
    if (!isAboutTheFile(error)) return false;
    sheet.patch({ refusal: uploadRefusalMessage(error) });
    return true;
  };
  const submit = (): void => {
    if (add.isPending) return;
    const { document, errors } = readHanded({ ...draft, refusal: null });
    setShowErrors(hasErrors(errors));
    const guest = household.guests.find(({ id }) => id === draft.guestId);
    if (checks.blocked(errors) || !document || !draft.file || !guest) return;
    const given = { guestId: guest.id, document, file: draft.file.file };
    const said = `We have ${guestName(guest)}’s document`;
    change(add, given, () => ({ title: said, tone: "success" }), refused);
  };
  return {
    ...{ draft, patch, submit, isPending: add.isPending, fieldRef: checks.fieldRef },
    errors: showErrors || draft.refusal ? readHanded(draft).errors : NO_ERRORS,
    choose: () => void choose(),
  };
}

export type AddIdentityForm = ReturnType<typeof useAddIdentityForm>;
