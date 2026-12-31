import type { ReactNode } from "react";

import { SectionError, Skeleton } from "@ampm/ui";

import { Panel } from "./panel";

export interface PartGateProps<Part> {
  /** The part's name, over it when it could not be read. */
  readonly title: string;
  readonly query: {
    readonly data: Part | undefined;
    readonly isError: boolean;
    readonly error: unknown;
    readonly refetch: () => unknown;
  };
  readonly children: (part: Part) => ReactNode;
  /** For a part under a heading of the page's, without a panel: only its place is kept. */
  readonly isPlain?: boolean | undefined;
  readonly testID: string;
}

/**
 * One part of a page that is read by itself, since each private part of a vendor or a guest has a permission of its own
 * (D-328, D-354): its place is kept while it loads, a failure can be tried again, and a refusal leaves nothing.
 *
 *   <PartGate title="Contact" query={contact} testID="vendor-contact">{(it) => <Panel …/>}</PartGate>
 */
export function PartGate<Part>({
  title,
  query,
  children,
  isPlain = false,
  testID,
}: PartGateProps<Part>) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  }
  if (isPlain) return <Skeleton className="h-24 w-full" testID={`${testID}-loading`} />;
  return (
    <Panel title={title} testID={`${testID}-loading`}>
      <Skeleton className="h-16 w-full" />
    </Panel>
  );
}
