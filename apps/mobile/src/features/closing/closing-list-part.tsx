import { useClosingList } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { ClosingListPanel } from "./closing-list-panel";
import type { ListPermissions } from "./use-closing-permissions";

export interface ClosingListPartProps {
  readonly projectId: string;
  readonly may: ListPermissions;
  /** On a closed wedding the list is what was settled, no longer what is to do. */
  readonly isClosed: boolean;
}

/** The closing list with its loading and its failure. */
export function ClosingListPart({ projectId, may, isClosed }: ClosingListPartProps) {
  const title = isClosed ? "Settled before it was closed" : "Before you can close";
  const { data, isError, error, refetch } = useClosingList(projectId);
  if (data) return <ClosingListPanel {...{ projectId, may, title }} list={data} />;
  if (!isError)
    return <Skeleton className="h-96 w-full rounded-3xl" testID="closing-list-loading" />;
  return <SectionError title={title} error={error} onRetry={() => void refetch()} />;
}
