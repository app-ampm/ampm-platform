import { useEffect, useState } from "react";

import { useCreateLeadSource, useUpdateLeadSource } from "@ampm/api-client";
import { isAppError, leadSourceKeyFor, type ReferenceLeadSource } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle, useToast } from "@ampm/ui";

/** Adding a source, or changing one; null closes the sheet. */
export type LeadSourceSheetMode =
  { readonly kind: "add" } | { readonly kind: "edit"; readonly source: ReferenceLeadSource } | null;

export interface LeadSourceSheetProps {
  readonly mode: LeadSourceSheetMode;
  readonly onClose: () => void;
}

const NAME_MIN = 2;

function nameError(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN || leadSourceKeyFor(trimmed).length < NAME_MIN) {
    return "Name the source with at least two letters or digits";
  }
  return trimmed.length > 80 ? "Keep it within 80 characters" : undefined;
}

function keyHelp(mode: LeadSourceSheetMode, name: string): string {
  if (mode?.kind === "edit")
    return `Filed as ${mode.source.sourceKey}; renaming relabels its leads`;
  const key = leadSourceKeyFor(name.trim());
  return key === "" ? "Sales pick it on New lead" : `Filed as ${key}`;
}

/** The sheet's name and switch, reset from the source each time it opens. */
function useSourceDraft(mode: LeadSourceSheetMode) {
  const [name, setName] = useState("");
  const [isActive, setActive] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    setName(mode?.kind === "edit" ? mode.source.name : "");
    setActive(mode?.kind === "edit" ? mode.source.isActive : true);
    setShowErrors(false);
  }, [mode]);
  return { name, setName, isActive, setActive, showErrors, setShowErrors };
}

/** The write the sheet sends: a new source, or the name and switch of one. */
function useSourceForm({ mode, onClose }: LeadSourceSheetProps) {
  const toast = useToast();
  const create = useCreateLeadSource();
  const update = useUpdateLeadSource();
  const { name, setName, isActive, setActive, showErrors, setShowErrors } = useSourceDraft(mode);
  const done = (title: string) => {
    toast.show({ title, tone: "success" });
    onClose();
  };
  const failed = (error: Error) =>
    toast.show({ title: isAppError(error) ? error.message : "Could not save", tone: "danger" });
  const submit = (): void => {
    if (!mode || create.isPending || update.isPending) return;
    if (nameError(name)) return setShowErrors(true);
    if (mode.kind === "add") {
      create.mutate(
        { name: name.trim() },
        { onSuccess: (s) => done(`${s.name} added`), onError: failed },
      );
      return;
    }
    const body = { name: name.trim(), isActive };
    update.mutate(
      { id: mode.source.id, body },
      { onSuccess: (s) => done(`${s.name} saved`), onError: failed },
    );
  };
  const error = showErrors ? nameError(name) : undefined;
  return {
    name,
    setName,
    isActive,
    setActive,
    error,
    submit,
    pending: create.isPending || update.isPending,
  };
}

interface SourceFieldsProps {
  readonly mode: LeadSourceSheetMode;
  readonly form: ReturnType<typeof useSourceForm>;
}

function SourceFields({ mode, form }: SourceFieldsProps) {
  const isSystem = mode?.kind === "edit" && mode.source.isSystem;
  return (
    <Stack gap={4}>
      <Input
        label="Name"
        required
        value={form.name}
        onChangeText={form.setName}
        helpText={keyHelp(mode, form.name)}
        errorText={form.error}
        testID="lead-source-name"
      />
      {mode?.kind === "edit" ? (
        <Toggle
          label="On offer"
          description={
            isSystem
              ? "The platform files leads under this source itself, so it stays on offer"
              : "Retired sources leave the New lead form; their leads keep them"
          }
          value={form.isActive}
          onValueChange={form.setActive}
          disabled={isSystem}
          testID="lead-source-active"
        />
      ) : null}
    </Stack>
  );
}

/**
 * Add a lead source, or rename or retire one (TW-93, D-237). A source's key comes from its first name
 * and never changes. The platform's own sources (the website enquiry, access help) cannot be retired.
 */
export function LeadSourceSheet(props: LeadSourceSheetProps) {
  const { mode } = props;
  const form = useSourceForm(props);
  return (
    <Sheet
      open={mode !== null}
      onClose={props.onClose}
      title={mode?.kind === "edit" ? mode.source.name : "Add lead source"}
      testID="lead-source-sheet"
      footer={
        <Button fullWidth loading={form.pending} onPress={form.submit} testID="lead-source-save">
          {mode?.kind === "edit" ? "Save" : "Add source"}
        </Button>
      }
    >
      <SourceFields mode={mode} form={form} />
    </Sheet>
  );
}
