import { useState } from "react";

import { useUpdateSiteVisit } from "@ampm/api-client";
import type { SiteVisitStaffView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { isIsoDate, isoDateTimeFromDate } from "./consultancy-admin.form";
import { EditForm } from "./edit-record";
import { useFailureToast } from "./use-failure-toast";
import { noteOrNull, VisitFields, type VisitDraft } from "./visit-fields";

function useVisitEdit(visit: SiteVisitStaffView, enquiryId: string, onDone: () => void) {
  const toast = useToast();
  const fail = useFailureToast();
  const update = useUpdateSiteVisit(visit.id, enquiryId);
  const day = visit.scheduledAt.slice(0, 10);
  const [draft, setDraft] = useState<VisitDraft>({
    date: day,
    attendees: visit.attendeesText ?? "",
    outcome: visit.outcomeInternal ?? "",
  });
  const date = draft.date.trim();
  const isReady = isIsoDate(date);
  const save = (): void => {
    if (!isReady || update.isPending) return;
    update.mutate(
      {
        // Only a new day is sent: the client is told of a visit that moved.
        ...(date === day ? {} : { scheduledAt: isoDateTimeFromDate(date) }),
        attendeesText: noteOrNull(draft.attendees),
        outcomeInternal: noteOrNull(draft.outcome),
      },
      {
        onSuccess: () => {
          toast.show({ title: "Visit saved", tone: "success" });
          onDone();
        },
        onError: fail("Could not save the visit"),
      },
    );
  };
  const set = (patch: Partial<VisitDraft>): void => setDraft((prev) => ({ ...prev, ...patch }));
  return { draft, set, isReady, save, isSaving: update.isPending };
}

/** A visit's day, who comes and how it went, while it is proposed or confirmed. */
export function VisitEditForm({
  visit,
  enquiryId,
  onDone,
}: {
  readonly visit: SiteVisitStaffView;
  readonly enquiryId: string;
  readonly onDone: () => void;
}) {
  const { draft, set, isReady, save, isSaving } = useVisitEdit(visit, enquiryId, onDone);
  return (
    <EditForm ready={isReady} pending={isSaving} onSubmit={save} onCancel={onDone}>
      <VisitFields draft={draft} set={set} hasOutcome />
    </EditForm>
  );
}
