import type { ReactNode } from "react";

import { Row } from "@ampm/ui";

import { SearchField } from "./search-field";
import type { ListSearch } from "./team-list-header";

export interface ListToolsProps {
  /** The list's search, first in the row. */
  readonly search?: ListSearch | undefined;
  /** What narrows the list: `Select` and `DateRangeField` with `look="pill"`. */
  readonly children?: ReactNode;
  /** At the far end: another way to show the list, picking several. */
  readonly trailing?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The one row between a list's title and the list at a desk, in the team's new look: the search, what narrows the list,
 * and at the end what changes how it shows. A narrow window wraps it.
 *
 *   <ListTools search={{ label: "Search leads", words, onSearch: setWords, testID: "leads-search" }}>
 *     <Select look="pill" label="Stage" … />
 *   </ListTools>
 */
export function ListTools({ search, children, trailing, testID }: ListToolsProps) {
  return (
    <Row gap={2.5} wrap testID={testID}>
      {search ? (
        <SearchField
          label={search.label}
          hint={search.hint}
          onSearch={search.onSearch}
          initialWords={search.words}
          className="min-w-40 max-w-72 flex-1"
          testID={search.testID}
        />
      ) : null}
      {children}
      {trailing ? (
        <Row gap={2.5} className="ml-auto">
          {trailing}
        </Row>
      ) : null}
    </Row>
  );
}
