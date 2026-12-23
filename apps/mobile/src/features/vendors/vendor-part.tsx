import type { ReactNode } from "react";

import { Panel } from "@/components/panel";
import { SectionError, Skeleton } from "@ampm/ui";

export interface VendorPartProps<Part> {
  /** The part's name, over it when it could not be read. */
  readonly title: string;
  readonly query: {
    readonly data: Part | undefined;
    readonly isError: boolean;
    readonly error: unknown;
    readonly refetch: () => unknown;
  };
  readonly children: (part: Part) => ReactNode;
  readonly testID: string;
}

/**
 * One part of a vendor that is read by itself, since each private part has a permission of its own (D-328): its
 * place is kept while it loads, a failure can be tried again, and a refusal leaves nothing.
 *
 *   <VendorPart title="Contact" query={contact} testID="vendor-contact">{(it) => <Panel …/>}</VendorPart>
 */
export function VendorPart<Part>({ title, query, children, testID }: VendorPartProps<Part>) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  }
  return (
    <Panel title={title} testID={`${testID}-loading`}>
      <Skeleton className="h-16 w-full" />
    </Panel>
  );
}
