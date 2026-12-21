import { useEffect, useState } from "react";

import { useCreateLeadSource, useUpdateLeadSource } from "@ampm/api-client";
import { isAppError, leadSourceKeyFor, type ReferenceLeadSource } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle, useToast } from "@ampm/ui";

import { leadCountLabel } from "./reference-data.format";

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
    return "Give it a name of two letters or more";
  }
  return trimmed.length > 80 ? "Keep it to 80 characters" : undefined;
}

function nameHelp(mode: LeadSourceSheetMode): string {
  if (mode?.kind !== "edit") return "Sales picks it for a new lead";
  const { leadCount } = mode.source;
  return leadCount === 0
    ? "No lead has it yet"
    : `${leadCountLabel(leadCount)} with the old name ${leadCount === 1 ? "gets" : "get"} the new one`;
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
    toast.show({
      title:
        isAppError(error) && error.code === "conflict"
          ? "There’s already one with that name"
          : "We couldn’t save it",
      tone: "danger",
    });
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
        helpText={nameHelp(mode)}
        errorText={form.error}
        testID="lead-source-name"
      />
      {mode?.kind === "edit" ? (
        <Toggle
          label="People can pick it"
          description={
            isSystem
              ? "AMPM uses this one itself, so it always stays"
              : "Turned off, nobody can pick it for a new lead. Leads that have it keep it."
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
 * Add a way leads find AMPM, or rename one or stop offering it (TW-93, D-237). Its key comes from its
 * first name and never changes. The two AMPM uses itself (the website, help signing in) always stay.
 */
export function LeadSourceSheet(props: LeadSourceSheetProps) {
  const { mode } = props;
  const form = useSourceForm(props);
  return (
    <Sheet
      open={mode !== null}
      onClose={props.onClose}
      title={mode?.kind === "edit" ? mode.source.name : "How a lead found us"}
      testID="lead-source-sheet"
      footer={
        <Button fullWidth loading={form.pending} onPress={form.submit} testID="lead-source-save">
          {mode?.kind === "edit" ? "Save" : "Add it"}
        </Button>
      }
    >
      <SourceFields mode={mode} form={form} />
    </Sheet>
  );
}
