import {
  useAddProgrammeLine,
  useRemoveProgrammeLine,
  useUpdateProgrammeLine,
} from "@ampm/api-client";
import type { ProgrammeItem } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, Toggle } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { ChangeStep } from "@/features/weddings/change-step";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkLine,
  draftFromLine,
  LINE_FIELD_LABELS as LABELS,
  LINE_FIELD_ORDER,
  lineBody,
  lineChanges,
  type LineDraft,
  type LineErrors,
  type LineField,
} from "./programme-form";
import { TimesFields } from "./times-fields";

const TITLE_MAX = 255;
const DESCRIPTION_MAX = 10_000;

/** Whose programme it is, and what the person may do with its lines. */
export interface ProgrammeRights {
  readonly projectId: string;
  readonly functionId: string;
  readonly canShare: boolean;
  readonly canRemove: boolean;
}

export interface ProgrammeLineSheetProps extends ProgrammeRights {
  /** What the sheet is open for: a line to change, or `"new"`; null while it is closed. */
  readonly target: ProgrammeItem | "new" | null;
  readonly onClose: () => void;
}

interface LineForm extends Pick<BlockedSave<LineField>, "fieldRef"> {
  readonly draft: LineDraft;
  readonly patch: (next: Partial<LineDraft>) => void;
  readonly errors: Partial<LineErrors>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** The state, the checks and the save of a line: an edit sends only what it changed. */
function useLineForm(props: ProgrammeLineSheetProps, line: ProgrammeItem | null): LineForm {
  const { projectId, functionId, canShare, target, onClose } = props;
  const add = useAddProgrammeLine(projectId, functionId);
  const update = useUpdateProgrammeLine(projectId, functionId);
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(target !== null, line, draftFromLine);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const checks = useBlockedSave(LABELS, LINE_FIELD_ORDER);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (isPending) return;
    const errors = checkLine(draft);
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const title = draft.title.trim();
    if (!line) {
      const said = { title: `${title} is on the programme`, tone: "success" } as const;
      return change(add, lineBody(draft, canShare), () => said);
    }
    const body = lineChanges(draft, line, canShare);
    if (Object.keys(body).length === 0) return onClose();
    change(update, { itemId: line.id, body }, () => ({
      title: `${title} is saved`,
      tone: "success",
    }));
  };
  const errors = showErrors ? checkLine(draft) : {};
  return { draft, patch, errors, fieldRef: checks.fieldRef, isPending, submit };
}

function LineFields({ draft, patch, errors, fieldRef }: LineForm) {
  return (
    <>
      <TimesFields
        times={draft}
        onChange={patch}
        errors={errors}
        fieldRef={fieldRef}
        isStartRequired
        testID="line"
      />
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. Family performances"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="line-title"
      />
      <Input
        label="More about it"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        multiline
        maxLength={DESCRIPTION_MAX}
        testID="line-description"
      />
    </>
  );
}

interface SharingProps extends Pick<LineForm, "draft" | "patch"> {
  readonly canShare: boolean;
  readonly line: ProgrammeItem | null;
}

/** Whether the family reads the line: a switch for one who may share it, and words for one who may not. */
function Sharing({ canShare, line, draft, patch }: SharingProps) {
  if (canShare) {
    return (
      <Toggle
        value={draft.isShared}
        onValueChange={(isShared) => patch({ isShared })}
        label="The family sees it"
        description="When this is off, only the team reads the line"
        testID="line-shared"
      />
    );
  }
  return (
    <Text tone="muted">
      {line?.clientVisible
        ? "The family sees this line."
        : "Only the team sees this line, until the Project Manager shares it."}
    </Text>
  );
}

interface TakeOffProps extends Pick<ProgrammeRights, "projectId" | "functionId"> {
  readonly line: ProgrammeItem;
  readonly onClose: () => void;
}

function TakeOff({ projectId, functionId, line, onClose }: TakeOffProps) {
  const remove = useRemoveProgrammeLine(projectId, functionId);
  const change = useSheetChange(onClose);
  return (
    <ChangeStep
      label="Take it off the programme"
      what={
        line.clientVisible ? "The family no longer sees it either." : "It goes for the whole team."
      }
      isDestructive
      isLoading={remove.isPending}
      onPress={() =>
        change(remove, line.id, () => ({
          title: `${line.title} is off the programme`,
          tone: "success",
        }))
      }
      testID="line-remove"
    />
  );
}

/**
 * Add a line to a function's programme, or change or take off one that is there (TW-35, AC-07.3).
 *
 *   <ProgrammeLineSheet projectId={wedding.id} functionId={fn.id} target={editing} canShare canRemove onClose={close} />
 */
export function ProgrammeLineSheet(props: ProgrammeLineSheetProps) {
  const { projectId, functionId, canShare, canRemove, target, onClose } = props;
  const shown = useLast(target);
  const line = shown === "new" ? null : shown;
  const form = useLineForm(props, line);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={line ? line.title : "Add to the programme"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="line-submit">
          {line ? "Save" : "Add it"}
        </Button>
      }
      testID="line-sheet"
    >
      <Stack gap={4}>
        <LineFields {...form} />
        <Sharing canShare={canShare} line={line} draft={form.draft} patch={form.patch} />
        {line && canRemove ? (
          <TakeOff projectId={projectId} functionId={functionId} line={line} onClose={onClose} />
        ) : null}
      </Stack>
    </Sheet>
  );
}
