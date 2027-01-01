import { useReportIncident } from "@ampm/api-client";
import { INCIDENT_TEXT_MAX, isIncidentSerious, type WeddingIncidents } from "@ampm/core";
import { Input, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { DayButton } from "@/features/wedding-day/day-button";
import { holderOptions } from "@/features/wedding-day/holder-draft";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AboutFields, PlaceField } from "./about-fields";
import {
  everybody,
  freshReport,
  REPORT_FIELD_ORDER,
  REPORT_LABELS,
  reportBody,
  reportErrors,
  type ReportErrors,
} from "./incident-form";
import { WhoFields } from "./who-fields";

export interface ReportSheetProps {
  readonly projectId: string;
  readonly all: WeddingIncidents;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const NO_ERRORS: Partial<ReportErrors> = {};

function useReport({ projectId, all, isOpen, onClose }: ReportSheetProps) {
  const functions = useAtOpening(isOpen, isOpen ? all.functions : null);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, functions, freshReport);
  const report = useReportIncident(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(REPORT_LABELS, REPORT_FIELD_ORDER);
  const errors = reportErrors(draft);
  const submit = (): void => {
    const { category } = draft;
    if (report.isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors) || category === null) return;
    const title = isIncidentSerious(draft.severity)
      ? "Reported. Whoever runs the wedding has been told"
      : "Reported";
    change(report, reportBody({ ...draft, category }), () => ({ title, tone: "success" }));
  };
  return {
    draft,
    patch,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending: report.isPending,
    submit,
  };
}

type WhatProps = Pick<ReturnType<typeof useReport>, "draft" | "patch" | "errors" | "fieldRef">;

const WhatHappened = ({ draft, patch, errors, fieldRef }: WhatProps) => (
  <Input
    label={REPORT_LABELS.text}
    required
    multiline
    placeholder="e.g. Stage lights flicker. The power strip near the DJ is warm."
    value={draft.text}
    onChangeText={(text) => patch({ text })}
    errorText={errors.text}
    maxLength={INCIDENT_TEXT_MAX}
    ref={fieldRef("text")}
    testID="incident-text"
  />
);

/**
 * Report that something is wrong, in a few presses (Team-Incident, TW-75, AC-14.1): what it is about, how bad it is, what
 * happened, and where that is known who sees to it.
 *
 *   <ReportSheet projectId={projectId} all={all} isOpen={isOpen} onClose={close} />
 */
export function ReportSheet(props: ReportSheetProps) {
  const { all, isOpen, onClose } = props;
  const { draft, patch, errors, fieldRef, isPending, submit } = useReport(props);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title="What’s gone wrong?"
      footer={
        <DayButton fullWidth loading={isPending} onPress={submit} testID="incident-report-save">
          Report it
        </DayButton>
      }
      testID="incident-report-sheet"
    >
      <Stack gap={4}>
        <AboutFields draft={draft} onChange={patch} errorText={errors.category} />
        <WhatHappened {...{ draft, patch, errors, fieldRef }} />
        <PlaceField
          functions={all.functions}
          place={draft.place}
          onChange={(place) => patch({ place })}
        />
        <WhoFields
          {...{ draft, errors, fieldRef }}
          onChange={patch}
          options={holderOptions(everybody(all), null)}
        />
      </Stack>
    </Sheet>
  );
}
