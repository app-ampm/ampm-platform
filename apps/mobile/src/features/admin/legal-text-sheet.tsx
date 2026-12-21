import { useEffect, useState } from "react";

import { useCreateLegalDocument, useUpdateLegalDocument } from "@ampm/api-client";
import {
  isAppError,
  LEGAL_BODY_MAX,
  parseLegalBody,
  type LegalDocumentAdminView,
  type LegalDocumentKind,
} from "@ampm/core";
import { Button, Input, SegmentedControl, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { LegalBlocks } from "./legal-blocks";
import { LEGAL_FORMAT_HELP, LEGAL_KIND_NAME } from "./legal-texts.format";

/** Starting a draft of a text, or changing its draft; null closes the sheet. */
export type LegalTextSheetMode =
  | { readonly kind: "new"; readonly text: LegalDocumentKind; readonly from: string }
  | { readonly kind: "edit"; readonly draft: LegalDocumentAdminView }
  | null;

export interface LegalTextSheetProps {
  readonly mode: LegalTextSheetMode;
  readonly onClose: () => void;
}

const VERSION_MAX = 32;
const VIEWS = [
  { value: "write", label: "Write" },
  { value: "preview", label: "How it looks" },
] as const;

function textOf(mode: LegalTextSheetMode): LegalDocumentKind | null {
  if (!mode) return null;
  return mode.kind === "new" ? mode.text : mode.draft.kind;
}

function errorsOf(version: string, body: string) {
  const v = version.trim();
  const b = body.trim();
  return {
    version:
      v === ""
        ? "Give the version a name, such as 2027-01"
        : v.length > VERSION_MAX
          ? "Keep it to 32 characters"
          : undefined,
    body:
      b === "" ? "Write the text" : b.length > LEGAL_BODY_MAX ? "This text is too long" : undefined,
  };
}

/** The sheet's version and text, reset from the draft each time it opens. */
function useLegalDraft(mode: LegalTextSheetMode) {
  const [version, setVersion] = useState("");
  const [body, setBody] = useState("");
  const [view, setView] = useState<"write" | "preview">("write");
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    setVersion(mode?.kind === "edit" ? mode.draft.version : "");
    setBody(mode?.kind === "edit" ? mode.draft.body : (mode?.from ?? ""));
    setView("write");
    setShowErrors(false);
  }, [mode]);
  return { version, setVersion, body, setBody, view, setView, showErrors, setShowErrors };
}

function useLegalForm({ mode, onClose }: LegalTextSheetProps) {
  const toast = useToast();
  const create = useCreateLegalDocument();
  const update = useUpdateLegalDocument();
  const draft = useLegalDraft(mode);
  const errors = errorsOf(draft.version, draft.body);
  const failed = (error: Error) =>
    toast.show({
      title:
        isAppError(error) && error.code === "conflict"
          ? "That version name is taken. Choose another."
          : "We couldn’t save the draft",
      tone: "danger",
    });
  const saved = () => {
    toast.show({ title: "Draft saved", tone: "success" });
    onClose();
  };
  const submit = (): void => {
    if (!mode || create.isPending || update.isPending) return;
    if (errors.version || errors.body) return draft.setShowErrors(true);
    const fields = { version: draft.version.trim(), body: draft.body.trim() };
    if (mode.kind === "new") {
      create.mutate({ kind: mode.text, ...fields }, { onSuccess: saved, onError: failed });
      return;
    }
    update.mutate({ id: mode.draft.id, body: fields }, { onSuccess: saved, onError: failed });
  };
  const shown = draft.showErrors ? errors : { version: undefined, body: undefined };
  return { ...draft, errors: shown, submit, pending: create.isPending || update.isPending };
}

function LegalFields({ form }: { readonly form: ReturnType<typeof useLegalForm> }) {
  const blocks = parseLegalBody(form.body);
  return (
    <Stack gap={4}>
      <Input
        label="Version name"
        required
        value={form.version}
        onChangeText={form.setVersion}
        helpText="A new name each time, such as 2027-01"
        errorText={form.errors.version}
        testID="legal-text-version"
      />
      <SegmentedControl
        options={VIEWS}
        value={form.view}
        onChange={(next) => form.setView(next === "preview" ? "preview" : "write")}
        accessibilityLabel="Write it, or see how it looks"
        testID="legal-text-view"
      />
      {form.view === "write" ? (
        <Input
          label="Text"
          required
          multiline
          value={form.body}
          onChangeText={form.setBody}
          helpText={LEGAL_FORMAT_HELP}
          errorText={form.errors.body}
          testID="legal-text-body"
        />
      ) : blocks.length > 0 ? (
        <LegalBlocks blocks={blocks} testID="legal-text-preview" />
      ) : (
        <Text tone="muted">Nothing written yet</Text>
      )}
    </Stack>
  );
}

/**
 * Start a draft of a legal text, or change its draft (D-242). The text is plain, laid out by the same
 * rules on the website and in the preview. Saving never publishes: the draft's Publish does.
 */
export function LegalTextSheet(props: LegalTextSheetProps) {
  const form = useLegalForm(props);
  const text = textOf(props.mode);
  return (
    <Sheet
      open={props.mode !== null}
      onClose={props.onClose}
      title={text ? `The next ${LEGAL_KIND_NAME[text]}` : "Draft"}
      testID="legal-text-sheet"
      footer={
        <Button fullWidth loading={form.pending} onPress={form.submit} testID="legal-text-save">
          Save the draft
        </Button>
      }
    >
      <LegalFields form={form} />
    </Sheet>
  );
}
