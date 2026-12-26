import { useAskException } from "@ampm/api-client";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { MomentFields } from "@/features/wedding-day/moment-fields";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  ASK_LABELS as LABELS,
  ASK_ORDER,
  askBody,
  askDraft,
  askErrors,
  type AskErrors,
  type CheckOfFunction,
} from "./exception-form";

const TEXT_MAX = 1000;
const NO_ERRORS: Partial<AskErrors> = {};

export interface ExceptionSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: CheckOfFunction | null;
  readonly onClose: () => void;
}

function useAsk({ projectId, target, onClose }: ExceptionSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, askDraft);
  const ask = useAskException(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(LABELS, ASK_ORDER);
  const errors = askErrors(draft, new Date());
  const submit = (): void => {
    if (!opened || ask.isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const { check } = opened;
    change(ask, { checkId: check.id, wish: askBody(draft, check) }, () => ({
      title: "The Super Admins have been asked",
      tone: "success",
    }));
  };
  const { fieldRef } = checks;
  const shown = showErrors ? errors : NO_ERRORS;
  return { opened, draft, patch, errors: shown, fieldRef, isPending: ask.isPending, submit };
}

type Ask = ReturnType<typeof useAsk>;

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
 *   <AskExceptionSheet projectId={projectId} target={target} onClose={close} />
 */
export function AskExceptionSheet(props: ExceptionSheetProps) {
  const form = useAsk(props);
  const { opened, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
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
        <Text>
          {`To let the ${opened?.function.name ?? ""} go live without “${opened?.check.title ?? ""}”.`}
        </Text>
        <AskFields form={form} />
      </Stack>
    </Sheet>
  );
}
