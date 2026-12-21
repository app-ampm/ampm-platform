import { useState } from "react";

import { useUpdateBookingMilestone } from "@ampm/api-client";
import { rupeesFromMinor, type BookingMilestoneStaffView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { EditForm } from "./edit-record";
import { milestoneTerms, MilestoneTermsFields, type MilestoneTermsDraft } from "./milestone-fields";
import { useFailureToast } from "./use-failure-toast";

function useMilestoneEdit(
  milestone: BookingMilestoneStaffView,
  enquiryId: string,
  onDone: () => void,
) {
  const toast = useToast();
  const fail = useFailureToast();
  const update = useUpdateBookingMilestone(milestone.id, enquiryId);
  const [draft, setDraft] = useState<MilestoneTermsDraft>({
    due: milestone.dueAt?.slice(0, 10) ?? "",
    amount: milestone.amount ? rupeesFromMinor(milestone.amount.minor) : "",
  });
  const terms = milestoneTerms(draft);
  const save = (): void => {
    if (terms === null || update.isPending) return;
    update.mutate(terms, {
      onSuccess: () => {
        toast.show({ title: "Milestone saved", tone: "success" });
        onDone();
      },
      onError: fail("Could not save the milestone"),
    });
  };
  const set = (patch: Partial<MilestoneTermsDraft>): void =>
    setDraft((prev) => ({ ...prev, ...patch }));
  return { draft, set, isReady: terms !== null, save, isSaving: update.isPending };
}

/** A booking step's due date and amount, while it is still to be done; its kind stays as it was added. */
export function MilestoneEditForm({
  milestone,
  enquiryId,
  onDone,
}: {
  readonly milestone: BookingMilestoneStaffView;
  readonly enquiryId: string;
  readonly onDone: () => void;
}) {
  const { draft, set, isReady, save, isSaving } = useMilestoneEdit(milestone, enquiryId, onDone);
  return (
    <EditForm ready={isReady} pending={isSaving} onSubmit={save} onCancel={onDone}>
      <MilestoneTermsFields draft={draft} set={set} />
    </EditForm>
  );
}
