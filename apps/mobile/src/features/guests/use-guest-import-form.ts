import { useState } from "react";

import { useAddGuestImport, useGuestImportCheck, useReadGuestFile } from "@ampm/api-client";
import {
  contentKindAccept,
  isAppError,
  type GuestImportCheck,
  type GuestImportFile,
  type GuestImportPlanInput,
  type GuestImportResult,
} from "@ampm/core";
import { pickFile, useToast, type PickedFile } from "@ampm/ui";

import { uploadRefusalMessage } from "@/features/hotels-admin/document-upload.form";
import { useFieldFocus } from "@/features/hotels-admin/use-field-focus";
import type { useBlockedSaveToast } from "@/features/hotels-admin/use-sheet-form";

import {
  asksOfBlanks,
  draftOfImport,
  hasQuestions,
  planOf,
  type ImportDraft,
} from "./guest-import-form";
import type { ImportStep } from "./guest-import.format";

const ACCEPT = `${contentKindAccept(["xlsx"])},text/csv,.csv`;

interface OpenedFile {
  readonly picked: PickedFile;
  readonly file: GuestImportFile;
}

/** Choosing a file, and reading it: again for another sheet of it. */
function useFile(projectId: string, onOpened: (opened: OpenedFile) => void) {
  const toast = useToast();
  const read = useReadGuestFile(projectId);
  const [refusal, setRefusal] = useState<string | undefined>();
  const open = async (picked: PickedFile, sheet?: number): Promise<void> => {
    setRefusal(undefined);
    try {
      onOpened({ picked, file: await read.mutateAsync({ file: picked.file, sheet }) });
    } catch (error) {
      setRefusal(uploadRefusalMessage(error));
    }
  };
  const choose = async (): Promise<void> => {
    const picked = await pickFile(ACCEPT);
    // A phone app has no way to choose one yet.
    if (picked) await open(picked);
    else toast.show({ title: "Add files from the website", tone: "info" });
  };
  return { refusal, choose, open, isReading: read.isPending };
}

/** What the plan would add, asked of the server each time the plan changes. */
function useChecked(projectId: string, opened: OpenedFile | null, draft: ImportDraft | null) {
  const plan = draft ? planOf(draft) : null;
  const check = useGuestImportCheck({ projectId, importId: opened?.file.id, plan });
  return {
    plan,
    check,
    /** For the plan as it stands now; undefined while it is being asked. */
    checked: plan && !check.isPlaceholderData ? check.data : undefined,
  };
}

/** The one press that writes to the list. */
function useAdding(projectId: string) {
  const toast = useToast();
  const adding = useAddGuestImport(projectId);
  const [result, setResult] = useState<GuestImportResult | null>(null);
  const add = (importId: string | undefined, plan: GuestImportPlanInput | null): void => {
    if (!importId || !plan || adding.isPending) return;
    void adding.mutateAsync({ importId, plan }).then(setResult, (error: Error) =>
      toast.show({
        title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
        tone: "danger",
      }),
    );
  };
  return { result, setResult, add, isAdding: adding.isPending };
}

/** What the columns' step needs before the next one, in the order it asks. */
const NEEDED = {
  names: "The guests’ names",
  blanks: "Where no household is written",
  side: "Whose guests they are",
} as const;
const ORDER = ["names", "blanks", "side"] as const;
type Missing = Readonly<Record<keyof typeof NEEDED, string | undefined>>;
const NOTHING_MISSING: Missing = { names: undefined, blanks: undefined, side: undefined };

const missingOf = (
  hasNames: boolean,
  draft: ImportDraft | null,
  checked: GuestImportCheck | undefined,
): Missing => ({
  names: hasNames ? undefined : "Say which column has the guests’ names",
  blanks: draft && checked && asksOfBlanks(draft, checked) ? "Choose where they belong" : undefined,
  side: draft?.side ? undefined : "Choose whose guests they are",
});

/** Which step stands open, and how the way on and back run past a step with nothing in it. */
function useSteps(checked: GuestImportCheck | undefined, missing: Missing) {
  const [step, setStep] = useState<ImportStep>("file");
  const [showErrors, setShowErrors] = useState(false);
  const { fieldRef, focusField } = useFieldFocus<keyof typeof NEEDED>();
  const asks = checked !== undefined && hasQuestions(checked);
  /** The way on; `sayBlocked` tells what is missing, for as long as the step it is about stands open. */
  const next = (sayBlocked: ReturnType<typeof useBlockedSaveToast>): void => {
    if (step === "file") setStep("match");
    if (step === "fix") setStep("add");
    if (step !== "match") return;
    setShowErrors(true);
    const first = ORDER.find((key) => missing[key] !== undefined);
    if (first) {
      sayBlocked(NEEDED[first], missing[first] ?? "");
      focusField(first);
    } else if (checked) setStep(asks ? "fix" : "add");
  };
  const previous = (): void => {
    if (step === "match") setStep("file");
    else setStep(step === "add" && asks ? "fix" : "match");
  };
  const errors = showErrors ? missing : NOTHING_MISSING;
  return { step, setStep, setShowErrors, errors, fieldRef, next, previous };
}

/**
 * A family's file on its way to the guest list: what was chosen, what the team says of it, what that would add, and
 * which step stands open. Nothing is on the list before `submit`.
 *
 *   const form = useGuestImportForm(projectId);
 */
export function useGuestImportForm(projectId: string) {
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [opened, setOpened] = useState<OpenedFile | null>(null);
  const { plan, check, checked } = useChecked(projectId, opened, draft);
  const missing = missingOf(plan !== null, draft, checked);
  const { setStep, setShowErrors, ...steps } = useSteps(checked, missing);
  const { result, setResult, add, isAdding } = useAdding(projectId);
  const source = useFile(projectId, (next) => {
    setOpened(next);
    setDraft((before) => draftOfImport(next.file, before ?? undefined));
    setStep("match");
  });
  const startAgain = (): void => {
    setOpened(null);
    setDraft(null);
    setResult(null);
    setShowErrors(false);
    setStep("file");
  };
  return {
    ...source,
    ...steps,
    opened,
    draft,
    setDraft,
    check,
    checked,
    /** Whether a column has the guests' names, without which there is nothing to check. */
    hasNames: plan !== null,
    result,
    isAdding,
    submit: () => add(opened?.file.id, plan),
    startAgain,
  };
}

export type GuestImportForm = ReturnType<typeof useGuestImportForm>;
/** The form once a file is open, which every step after the first is about. */
export type OpenImportForm = GuestImportForm & {
  readonly opened: OpenedFile;
  readonly draft: ImportDraft;
};

export const isOpen = (form: GuestImportForm): form is OpenImportForm =>
  form.opened !== null && form.draft !== null;
