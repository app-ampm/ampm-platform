import { useQueries } from "@tanstack/react-query";

/** Which of a family's weddings something is on. */
export interface WeddingOf {
  /** Null once every wedding was read and none has it. */
  readonly projectId: string | null | undefined;
  readonly error: Error | null;
  readonly refetch: () => void;
}

/** The list a thing would be in, for one wedding. */
interface ListQuery {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: {
    readonly signal: AbortSignal;
  }) => Promise<{ readonly items: readonly { readonly id: string }[] }>;
}

/**
 * Which of the family's weddings something is on, by the lists it would be in: a message names the vendor or the
 * design alone.
 *
 *   const { projectId } = useWeddingOf(designId, weddingIds, designsQuery);
 */
export function useWeddingOf(
  id: string,
  projectIds: readonly string[],
  queryOf: (projectId: string) => ListQuery,
): WeddingOf {
  return useQueries({
    queries: projectIds.map((projectId) => queryOf(projectId)),
    combine: (results) => {
      const at = results.findIndex(({ data }) => data?.items.some((item) => item.id === id));
      const isAllRead = results.every(({ data }) => data !== undefined);
      return {
        projectId: projectIds[at] ?? (isAllRead ? null : undefined),
        error: results.find(({ isError }) => isError)?.error ?? null,
        refetch: () => results.forEach((result) => void result.refetch()),
      };
    },
  });
}
