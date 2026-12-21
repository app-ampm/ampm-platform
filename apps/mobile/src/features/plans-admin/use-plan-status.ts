import { usePlanStatusMove, type PlanStatusMove } from "@ampm/api-client";
import { isAppError, type PlanAdminView } from "@ampm/core";
import { useToast } from "@ampm/ui";

const DONE: Record<PlanStatusMove, string> = {
  publish: "The plan is on sale",
  retire: "The plan is no longer sold",
};

/** Put a plan on sale or stop selling it, with a toast either way (TW-92). */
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
            title: isAppError(error) ? error.message : "We couldn’t change the plan",
            tone: "danger",
          }),
      },
    );
  };
  return { run, pending: move.isPending };
}
