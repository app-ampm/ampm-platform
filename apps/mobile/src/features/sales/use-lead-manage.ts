import { useAssignLeadOwner, useMe, useMergeLead } from "@ampm/api-client";
import { isAppError, type LeadView } from "@ampm/core";
import { useToast } from "@ampm/ui";

type ShowToast = ReturnType<typeof useToast>["show"];

function errorToast(show: ShowToast, verb: string) {
  return (error: Error): void => {
    show({ title: isAppError(error) ? error.message : `Could not ${verb}`, tone: "danger" });
  };
}

/** Taking a lead on, letting it go, and merging a duplicate into its original, each with its toast. */
export function useLeadManage(lead: LeadView) {
  const toast = useToast();
  const myUserId = useMe().data?.principal.userId;
  const assign = useAssignLeadOwner(lead.id);
  const merge = useMergeLead(lead.id);
  const setOwner = (ownerUserId: string | null): void => {
    if (assign.isPending) return;
    assign.mutate(
      { ownerUserId },
      {
        onSuccess: () =>
          toast.show({
            title: ownerUserId ? "You look after this lead now" : "Handed back",
            tone: "success",
          }),
        onError: errorToast(toast.show, "change the owner"),
      },
    );
  };
  const confirmMerge = (onDone: () => void): void => {
    if (merge.isPending || !lead.duplicateOfLeadId) return;
    merge.mutate(
      { survivorLeadId: lead.duplicateOfLeadId },
      {
        onSuccess: () => {
          toast.show({ title: "Lead merged into the original", tone: "success" });
          onDone();
        },
        onError: errorToast(toast.show, "merge the lead"),
      },
    );
  };
  return {
    myUserId,
    isMine: myUserId !== undefined && lead.ownerUserId === myUserId,
    setOwner,
    confirmMerge,
    assigning: assign.isPending,
    merging: merge.isPending,
  };
}

export type LeadManage = ReturnType<typeof useLeadManage>;
