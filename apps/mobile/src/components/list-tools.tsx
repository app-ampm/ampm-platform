import type { ReactNode } from "react";

import { Row, ScrollRow, Stack } from "@ampm/ui";

import { SearchField } from "./search-field";
import type { ListSearch } from "./team-list-header";

export interface ListToolsProps {
  /** The list's search, over what narrows it. */
  readonly search?: ListSearch | undefined;
  /** What narrows the list: `FilterChip`s, and `Select` and `DateRangeField` with `look="pill"`. */
  readonly children?: ReactNode;
  /** At the far end: another way to show the list, picking several. */
  readonly trailing?: ReactNode;
  /** On a phone what narrows the list is one line that rolls sideways. */
  readonly isRolling?: boolean | undefined;
  readonly testID?: string | undefined;
}

function Narrowing({ children, trailing, isRolling }: ListToolsProps) {
  if (isRolling) {
    return (
      <ScrollRow bleeds contentClassName="gap-2" accessibilityLabel="What the list shows">
        {children}
        {trailing}
      </ScrollRow>
    );
  }
  return (
    <Row gap={2} wrap>
      {children}
      {trailing ? (
        <Row gap={2.5} className="ml-auto">
          {trailing}
        </Row>
      ) : null}
    </Row>
  );
}

/**
 * What stands between a list's title and the list at a desk, in the team's new look (AHotelsTeam): the search across the
 * page, then what narrows the list, and at the end what changes how it shows. A narrow window wraps the second line.
 *
 *   <ListTools search={{ label: "Search leads", words, onSearch: setWords, testID: "leads-search" }}>
 *     <Select look="pill" label="Stage" … />
 *   </ListTools>
 */
export function ListTools({ search, testID, ...narrowing }: ListToolsProps) {
  return (
    <Stack gap={4} testID={testID}>
      {search ? (
        <SearchField
          label={search.label}
          hint={search.hint}
          onSearch={search.onSearch}
          initialWords={search.words}
          testID={search.testID}
        />
      ) : null}
      {narrowing.children || narrowing.trailing ? <Narrowing {...narrowing} /> : null}
    </Stack>
  );
}
