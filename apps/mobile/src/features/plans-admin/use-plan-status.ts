import { usePlanStatusMove, type PlanStatusMove } from "@ampm/api-client";
import { isAppError, type PlanAdminView } from "@ampm/core";
import { useToast } from "@ampm/ui";

const DONE: Record<PlanStatusMove, string> = {
  publish: "Plan published: it is on sale",
  retire: "Plan retired: no longer sold",
};

/** Publish or retire the plan open in the detail, with a toast either way (TW-92). */
export function usePlanStatus(plan: PlanAdminView | null, onDone: () => void) {
  const toast = useToast();
  const move = usePlanStatusMove();
  const run = (kind: PlanStatusMove): void => {
    if (!plan || move.isPending) return;
    move.mutate(
      { id: plan.id, move: kind },
      {
        onSuccess: () => {
          toast.show({ title: DONE[kind], tone: "success" });
          onDone();
        },
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not change the plan",
            tone: "danger",
          }),
      },
    );
  };
  return { run, pending: move.isPending };
}
