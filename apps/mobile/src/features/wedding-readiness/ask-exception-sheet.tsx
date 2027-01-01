import { useAskException } from "@ampm/api-client";
import { Button, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { MomentFields } from "@/features/wedding-day/moment-fields";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  ASK_OF_LABELS as LABELS,
  ASK_OF_ORDER,
  askBody,
  askOfDraft,
  askOfErrors,
  askOfPicked,
  type AskOfErrors,
  type CheckOfFunction,
} from "./exception-form";

const TEXT_MAX = 1000;
const NO_ERRORS: Partial<AskOfErrors> = {};

export interface AskExceptionSheetProps {
  readonly projectId: string;
  /** What can be asked for, all before one function; null while the sheet is closed. */
  readonly among: readonly CheckOfFunction[] | null;
  readonly onClose: () => void;
}

function useAsk({ projectId, among, onClose }: AskExceptionSheetProps) {
  const isOpen = among !== null;
  const opened = useAtOpening(isOpen, among);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, askOfDraft);
  const ask = useAskException(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(LABELS, ASK_OF_ORDER);
  const errors = askOfErrors(draft, new Date());
  const picked = opened?.find(({ check }) => check.id === draft.checkId);
  const submit = (): void => {
    if (ask.isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors) || !picked) return;
    const { check } = picked;
    change(ask, { checkId: check.id, wish: askBody(draft, check) }, () => ({
      title: "The Super Admins have been asked",
      tone: "success",
    }));
  };
  const { fieldRef } = checks;
  const shown = showErrors ? errors : NO_ERRORS;
  const onPick = (target: CheckOfFunction): void => patch(askOfPicked(draft, target));
  const all = opened ?? [];
  return {
    all,
    picked,
    onPick,
    draft,
    patch,
    errors: shown,
    fieldRef,
    isPending: ask.isPending,
    submit,
  };
}

type Ask = ReturnType<typeof useAsk>;

/** Which of them, where there is a choice. */
function WhichCheck({ form: { all, onPick, draft, errors, fieldRef } }: { readonly form: Ask }) {
  if (all.length < 2) return null;
  return (
    <Select
      label={LABELS.checkId}
      required
      value={draft.checkId}
      options={all.map(({ check }) => ({ value: check.id, label: check.title }))}
      onChange={(id) => {
        const target = all.find(({ check }) => check.id === id);
        if (target) onPick(target);
      }}
      errorText={errors.checkId}
      ref={fieldRef("checkId")}
      testID="exception-check"
    />
  );
}

/** What is asked: by name once it is known which. */
function askWords({ all, picked }: Ask): string {
  const name = all[0]?.function.name ?? "";
  if (!picked) return `To let the ${name} go live without one of its checks.`;
  return `To let the ${name} go live without “${picked.check.title}”.`;
}

function AskFields({ form: { draft, patch, errors, fieldRef } }: { readonly form: Ask }) {
  return (
    <>
      <Input
        label={LABELS.reason}
        required
        multiline
        value={draft.reason}
        onChangeText={(reason) => patch({ reason })}
        errorText={errors.reason}
        maxLength={TEXT_MAX}
        ref={fieldRef("reason")}
        testID="exception-reason"
      />
      <Input
        label={LABELS.cover}
        required
        multiline
        placeholder="e.g. The hotel’s own generator stands by"
        value={draft.cover}
        onChangeText={(cover) => patch({ cover })}
        errorText={errors.cover}
        maxLength={TEXT_MAX}
        ref={fieldRef("cover")}
        testID="exception-cover"
      />
      <MomentFields
        label={LABELS.day}
        isRequired
        moment={draft}
        onChange={patch}
        errors={errors}
        fieldRef={fieldRef}
        testID="exception"
      />
    </>
  );
}

/**
 * Ask a Super Admin to let a function go live without one of its checks, for a time (AC-13.2, D-402).
 *
 *   <AskExceptionSheet projectId={projectId} among={[target]} onClose={close} />
 */
export function AskExceptionSheet(props: AskExceptionSheetProps) {
  const form = useAsk(props);
  const { isPending, submit } = form;
  return (
    <Sheet
      open={props.among !== null}
      onClose={props.onClose}
      title="Ask for an exception"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="exception-ask">
          Ask a Super Admin
        </Button>
      }
      testID="exception-ask-sheet"
    >
      <Stack gap={4}>
        <Text>{askWords(form)}</Text>
        <WhichCheck form={form} />
        <AskFields form={form} />
      </Stack>
    </Sheet>
  );
}
