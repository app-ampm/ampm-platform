import { useChangeIncident } from "@ampm/api-client";
import { INCIDENT_TEXT_MAX, INCIDENT_TITLE_MAX, type DayFunction, type Incident } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle } from "@ampm/ui";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AboutFields, PlaceField } from "./about-fields";
import { draftFromIncident, saidEdits, type SaidDraft } from "./incident-form";

export interface SaidSheetProps {
  readonly projectId: string;
  readonly functions: readonly DayFunction[];
  /** Null while the sheet is closed. */
  readonly target: Incident | null;
  readonly onClose: () => void;
}

function useSaid({ projectId, target, onClose }: SaidSheetProps) {
  const isOpen = target !== null;
  const incident = useAtOpening(isOpen, target);
  const form = useSheetDraft(isOpen, incident, draftFromIncident);
  const update = useChangeIncident(projectId);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = form;
  const isWrong = withoutNul(draft.title).trim() === "";
  const submit = (): void => {
    if (!incident || update.isPending) return;
    setShowErrors(isWrong);
    if (isWrong) return;
    const changes = saidEdits(draft, incident);
    if (Object.keys(changes).length === 0) return onClose();
    change(update, { incidentId: incident.id, change: changes }, () => ({
      title: "Saved",
      tone: "success",
    }));
  };
  return { draft, patch, isWrong: isWrong && showErrors, isPending: update.isPending, submit };
}

interface WordsProps {
  readonly draft: SaidDraft;
  readonly patch: (next: Partial<SaidDraft>) => void;
  readonly isWrong: boolean;
}

const Words = ({ draft, patch, isWrong }: WordsProps) => (
  <>
    <Input
      label="What happened"
      required
      value={draft.title}
      onChangeText={(title) => patch({ title })}
      errorText={isWrong ? "Say what happened" : undefined}
      maxLength={INCIDENT_TITLE_MAX}
      testID="incident-title"
    />
    <Input
      label="More about it"
      multiline
      value={draft.description}
      onChangeText={(description) => patch({ description })}
      maxLength={INCIDENT_TEXT_MAX}
      testID="incident-description"
    />
  </>
);

/**
 * Change what an incident says, and whether the family reads of it, for whoever runs the wedding (TW-75, AC-14.4).
 *
 *   <SaidSheet projectId={projectId} functions={functions} target={incident} onClose={close} />
 */
export function SaidSheet(props: SaidSheetProps) {
  const { functions, target, onClose } = props;
  const { draft, patch, isWrong, isPending, submit } = useSaid(props);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title="Change what it says"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="incident-said-save">
          Save
        </Button>
      }
      testID="incident-said-sheet"
    >
      <Stack gap={4}>
        <Words {...{ draft, patch, isWrong }} />
        <AboutFields
          draft={draft}
          onChange={({ category, ...next }) => patch({ ...next, ...(category && { category }) })}
        />
        <PlaceField {...{ functions }} place={draft.place} onChange={(place) => patch({ place })} />
        <Toggle
          label="The family reads of it"
          description="What happened, and whether it is fixed. Never the rest, who has it or how bad it is."
          value={draft.isShownToFamily}
          onValueChange={(isShownToFamily) => patch({ isShownToFamily })}
          testID="incident-family"
        />
      </Stack>
    </Sheet>
  );
}
