import { useApprovals, useWeddingApprovalStanding } from "@ampm/api-client";

/**
 * Everything one wedding's family has been asked: how it stands, what waits (the soonest day first) and what
 * they answered (the newest first), less the versions a newer one replaced, which are counted nowhere. Two lists rather than one, so that what waits is all here to remind them of
 * whichever of them is on show.
 *
 *   const { standing, waiting, decided } = useWeddingAsked(wedding.id);
 */
export function useWeddingAsked(projectId: string) {
  const standing = useWeddingApprovalStanding(projectId);
  const waiting = useApprovals({ state: "waiting", projectId });
  const decided = useApprovals({ state: "decided", projectId });
  const failed = [standing, waiting, decided].find(({ isError }) => isError);
  return {
    standing,
    waiting,
    decided,
    isPending: standing.isPending || waiting.isPending || decided.isPending,
    error: failed?.error ?? null,
    refetch: (): void => {
      for (const query of [standing, waiting, decided]) void query.refetch();
    },
  };
}
