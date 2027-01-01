import { useState, type ReactNode } from "react";

import {
  Button,
  Row,
  ScreenHeader,
  Stack,
  useLayoutAt,
  type IconName,
  type PageLink,
} from "@ampm/ui";

import { SearchField } from "./search-field";

/** A list's search, wherever the window has room for it. */
export interface ListSearch {
  /** What it searches: "Search leads". */
  readonly label: string;
  /** What may be typed: "Couple, place or code". Default the label. */
  readonly hint?: string | undefined;
  /** What is searched now. */
  readonly words: string;
  readonly onSearch: (words: string) => void;
  /** On a phone, behind a round button beside the title: a page whose first card should be in sight (AmLeads). */
  readonly isFolded?: boolean | undefined;
  readonly testID: string;
}

interface AddOf {
  /** What it adds: "New lead". */
  readonly label: string;
  readonly testID: string;
  readonly icon?: IconName | undefined;
  readonly press: PageLink | { readonly onPress: () => void };
}

export interface TeamListHeaderProps {
  readonly title: string;
  readonly subtitle?: string | undefined;
  /** Only where the menu does not list the page. */
  readonly onBack?: (() => void) | undefined;
  /** Where that leads: "Settings". */
  readonly backLabel?: string | undefined;
  /** A phone has it under the title; at a desk it is with what narrows the list (`ListTools`). */
  readonly search?: ListSearch | undefined;
  /** The page's one gold button, for whoever may add. */
  readonly add?: AddOf | undefined;
  /** Beside the gold button: a phone's round ones, a desk's other actions. */
  readonly actions?: ReactNode;
}

interface SearchToggleProps extends Pick<ListSearch, "label" | "testID"> {
  readonly isOpen: boolean;
  readonly onPress: () => void;
}

/** The way to a phone's search: a round button that opens the field under the title and closes it again. */
function SearchToggle({ label, testID, isOpen, onPress }: SearchToggleProps) {
  return (
    <Button
      variant="night"
      size="sm"
      icon={isOpen ? "x" : "search"}
      accessibilityLabel={isOpen ? "Close the search" : label}
      aria-expanded={isOpen}
      onPress={onPress}
      testID={`${testID}-toggle`}
    />
  );
}

/** Where the list is short of room: the search and the rest are round buttons beside the title. */
function FoldedHeader(props: TeamListHeaderProps) {
  const { title, subtitle, onBack, backLabel, search, add, actions } = props;
  const [isSearching, setSearching] = useState(Boolean(search?.words));
  const toggle = (): void => {
    if (isSearching) search?.onSearch("");
    setSearching(!isSearching);
  };
  return (
    <Stack gap={3}>
      <ScreenHeader
        {...{ title, subtitle, onBack, backLabel }}
        trailing={
          <Row gap={2.5}>
            {search ? (
              <SearchToggle
                label={search.label}
                testID={search.testID}
                isOpen={isSearching}
                onPress={toggle}
              />
            ) : null}
            {actions}
            {add ? (
              <Button
                size="sm"
                icon={add.icon ?? "plus"}
                accessibilityLabel={add.label}
                {...add.press}
                testID={add.testID}
              />
            ) : null}
          </Row>
        }
      />
      {search && isSearching ? <HeaderSearch search={search} isOpenedNow /> : null}
    </Stack>
  );
}

function HeaderSearch({
  search,
  isOpenedNow = false,
}: {
  readonly search: ListSearch;
  /** It takes the cursor, as somebody has just asked for it. */
  readonly isOpenedNow?: boolean;
}) {
  return (
    <SearchField
      label={search.label}
      hint={search.hint}
      onSearch={search.onSearch}
      initialWords={search.words}
      autoFocus={isOpenedNow && search.words === ""}
      testID={search.testID}
    />
  );
}

/** A phone's: the title, the gold button under it, then the search across the page. */
function PhoneHeader(props: TeamListHeaderProps) {
  const { title, subtitle, onBack, backLabel, search, add, actions } = props;
  return (
    <Stack gap={4}>
      <ScreenHeader {...{ title, subtitle, onBack, backLabel }} />
      {add || actions ? (
        <Row gap={2.5} wrap>
          {add ? (
            <Button icon={add.icon} {...add.press} testID={add.testID}>
              {add.label}
            </Button>
          ) : null}
          {actions}
        </Row>
      ) : null}
      {search ? <HeaderSearch search={search} /> : null}
    </Stack>
  );
}

/**
 * The top of a list's page in the team's new look (AClients, AHotelsTeam): what the list is, a line about it and the one
 * gold button. On a phone the search stands under them; at a desk it is under the title with what narrows the list
 * (`ListTools`).
 *
 *   <TeamListHeader title="24 open leads" subtitle="Four need a call today." search={search} add={newLead} />
 */
export function TeamListHeader(props: TeamListHeaderProps) {
  const isWide = useLayoutAt("md");
  if (!isWide)
    return props.search?.isFolded ? <FoldedHeader {...props} /> : <PhoneHeader {...props} />;
  const { title, subtitle, onBack, backLabel, add, actions } = props;
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      onBack={onBack}
      backLabel={backLabel}
      actions={
        add || actions ? (
          <>
            {actions}
            {add ? (
              <Button icon={add.icon} {...add.press} testID={add.testID}>
                {add.label}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    />
  );
}
