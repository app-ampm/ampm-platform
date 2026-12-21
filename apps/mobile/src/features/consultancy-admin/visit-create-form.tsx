import { useState } from "react";

import { useCreateSiteVisit } from "@ampm/api-client";
import { useToast } from "@ampm/ui";

import { errorMessage, isIsoDate, isoDateTimeFromDate } from "./consultancy-admin.form";
import { FormCard } from "./consultancy-admin.form-widgets";
import { noteOrNull, VisitFields, type VisitDraft } from "./visit-fields";

function useVisitForm(enquiryId: string, onDone: () => void) {
  const toast = useToast();
  const create = useCreateSiteVisit(enquiryId);
  const [draft, setDraft] = useState<VisitDraft>({ date: "", attendees: "", outcome: "" });
  const ready = isIsoDate(draft.date.trim());
  const submit = (): void => {
    if (!ready || create.isPending) return;
    create.mutate(
      {
        enquiryId,
        scheduledAt: isoDateTimeFromDate(draft.date.trim()),
        attendeesText: noteOrNull(draft.attendees),
      },
      {
        onSuccess: () => {
          toast.show({ title: "Site visit scheduled", tone: "success" });
          onDone();
        },
        onError: (error) =>
          toast.show({
            title: errorMessage(error, "Could not schedule the visit"),
            tone: "danger",
          }),
      },
    );
  };
  const set = (patch: Partial<VisitDraft>): void => setDraft((prev) => ({ ...prev, ...patch }));
  return { draft, set, ready, pending: create.isPending, submit };
}

/**
 * Staff schedules a new site visit on the enquiry (SA/HT). A date is enough for the demo; the service
 * records it at midnight and advances the enquiry to `visit_scheduled`. Attendees are INTERNAL (absent
 * from the client view), so they are typed inside an InternalPanel.
 */
export function VisitCreateForm({
  enquiryId,
  onDone,
}: {
  readonly enquiryId: string;
  readonly onDone: () => void;
}) {
  const form = useVisitForm(enquiryId, onDone);
  return (
    <FormCard
      title="New site visit"
      description="It starts as proposed; confirm it from its card once the hotel agrees."
      submitLabel="Schedule visit"
      ready={form.ready}
      pending={form.pending}
      onSubmit={form.submit}
      onCancel={onDone}
      testID="visit-create-form"
    >
      <VisitFields draft={form.draft} set={form.set} />
    </FormCard>
  );
}
