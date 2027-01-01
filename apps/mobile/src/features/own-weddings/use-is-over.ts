import { useClientWeddings } from "@ampm/api-client";
import { isWeddingOver } from "@ampm/core";

/**
 * Whether one of the family's weddings is behind them, so that no page of it promises what is still to come; false until
 * their weddings are read.
 *
 *   const isOver = useIsOver(wedding.id);
 */
export function useIsOver(projectId: string): boolean {
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  return wedding !== undefined && isWeddingOver(wedding.status);
}
