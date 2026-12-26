import { useClosingList } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { ClosingListPanel } from "./closing-list-panel";
import type { ListPermissions } from "./use-closing-permissions";

export interface ClosingListPartProps {
  readonly projectId: string;
  readonly may: ListPermissions;
}

/** The closing list with its loading and its failure. */
export function ClosingListPart({ projectId, may }: ClosingListPartProps) {
  const { data, isError, error, refetch } = useClosingList(projectId);
  if (data) return <ClosingListPanel {...{ projectId, may }} list={data} />;
  if (!isError)
    return <Skeleton className="h-96 w-full rounded-3xl" testID="closing-list-loading" />;
  return <SectionError title="Before you can close" error={error} onRetry={() => void refetch()} />;
}
