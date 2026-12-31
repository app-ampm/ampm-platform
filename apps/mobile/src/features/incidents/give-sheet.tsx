import { useChangeIncident, useGiveIncident } from "@ampm/api-client";
import type { Incident, WeddingIncidents } from "@ampm/core";
import { Callout, Select, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { DayButton } from "@/features/wedding-day/day-button";
import { holderOptions, NOBODY } from "@/features/wedding-day/holder-draft";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  draftFromGiving,
  everybody,
  GIVE_FIELD_ORDER,
  GIVE_LABELS,
  giveErrors,
  nextOptions,
  nextSent,
  whoSent,
  type GiveErrors,
} from "./incident-form";
import { WhoFields } from "./who-fields";

export interface GiveSheetProps {
  readonly projectId: string;
  readonly all: WeddingIncidents;
  /** Whoever has it says only when they look again; whoever runs the wedding, whose it is as well. */
  readonly canGive: boolean;
  /** Null while the sheet is closed. */
  readonly target: Incident | null;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<GiveErrors> = {};

function useGiving({ projectId, canGive, target, onClose }: GiveSheetProps) {
  const isOpen = target !== null;
  const incident = useAtOpening(isOpen, target);
  const form = useSheetDraft(isOpen, incident, draftFromGiving);
  const give = useGiveIncident(projectId);
  const update = useChangeIncident(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(GIVE_LABELS, GIVE_FIELD_ORDER);
  const { draft, patch, showErrors, setShowErrors } = form;
  const errors = giveErrors(draft);
  const isPending = give.isPending || update.isPending;
  const submit = (): void => {
    if (!incident || isPending) return;
    const { id: incidentId, version } = incident;
    const nextCheckAt = nextSent(draft.next, incident.nextCheckAt, new Date());
    const said = (title: string) => () => ({ title, tone: "success" }) as const;
    if (!canGive) return change(update, { incidentId, change: { nextCheckAt } }, said("Saved"));
    setShowErrors(hasErrors(errors));
    const holder = whoSent(draft);
    if (checks.blocked(errors) || holder === null) return;
    change(give, { incidentId, give: { holder, nextCheckAt, version } }, said("They have it now"));
  };
  return {
    incident,
    draft,
    patch,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

/**
 * Give an incident to somebody, and say when it is looked at again (TW-75, AC-14.1).
 *
 *   <GiveSheet projectId={projectId} all={all} canGive={canRun} target={incident} onClose={close} />
 */
export function GiveSheet(props: GiveSheetProps) {
  const { all, canGive, target, onClose } = props;
  const { incident, draft, patch, errors, fieldRef, isPending, submit } = useGiving(props);
  const options = holderOptions(everybody(all), incident?.holder);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={canGive ? "Who sees to it?" : "When do you look again?"}
      footer={
        <DayButton fullWidth loading={isPending} onPress={submit} testID="incident-give-save">
          {canGive ? "Give it to them" : "Save"}
        </DayButton>
      }
      testID="incident-give-sheet"
    >
      <Stack gap={4}>
        <Text>{incident?.title}</Text>
        {canGive ? (
          <WhoFields
            {...{ draft, errors, fieldRef }}
            onChange={patch}
            options={options.filter(({ value }) => value !== NOBODY || draft.owner === NOBODY)}
          />
        ) : null}
        {errors.owner ? <Callout kind="danger" title={errors.owner} /> : null}
        <Select
          label="Look at it again"
          value={draft.next}
          options={nextOptions(incident?.nextCheckAt ?? null)}
          onChange={(next) => patch({ next })}
          testID="incident-next"
        />
      </Stack>
    </Sheet>
  );
}
