import { EmptyState, type EmptyStateProps } from "@ampm/ui";

import { useIsOver } from "./use-is-over";

export interface NothingSharedProps extends Pick<
  EmptyStateProps,
  "icon" | "title" | "description" | "testID"
> {
  readonly projectId: string;
  /** What the part holds, as in "No designs were shared here". */
  readonly what: string;
}

/**
 * A part of the family's wedding with nothing in it: when that comes and what they do with it then, or, once the wedding
 * is over, that there was none.
 *
 *   <NothingShared projectId={id} what="designs" title="Your designs show here once…" description="…" />
 */
export function NothingShared({
  projectId,
  what,
  title,
  description,
  ...rest
}: NothingSharedProps) {
  const isOver = useIsOver(projectId);
  return (
    <EmptyState
      {...rest}
      title={isOver ? `No ${what} were shared here` : title}
      description={isOver ? "If you miss something, ask AMPM." : description}
    />
  );
}
