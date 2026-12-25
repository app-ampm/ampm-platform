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
  /** The page shows nothing until something is searched, so a phone has the field open from the start. */
  readonly isWholePage?: boolean | undefined;
  readonly testID: string;
}

interface AddOf {
  /** What it adds: "New lead". */
  readonly label: string;
  readonly testID: string;
  /** Default a plus. */
  readonly icon?: IconName | undefined;
  readonly press: PageLink | { readonly onPress: () => void };
}

export interface TeamListHeaderProps {
  readonly title: string;
  readonly subtitle?: string | undefined;
  /** Only where the menu does not list the page. */
  readonly onBack?: (() => void) | undefined;
  /** A phone has it behind a round button; at a desk it is in the row under the title (`ListTools`). */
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

function PhoneHeader({ title, subtitle, onBack, search, add, actions }: TeamListHeaderProps) {
  const isAlwaysOpen = search?.isWholePage === true;
  const [isAsked, setSearching] = useState(Boolean(search?.words));
  const isSearching = isAlwaysOpen || isAsked;
  const toggle = (): void => {
    if (isSearching) search?.onSearch("");
    setSearching(!isSearching);
  };
  return (
    <Stack gap={3}>
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        onBack={onBack}
        trailing={
          <Row gap={2.5}>
            {search && !isAlwaysOpen ? (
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
      {search && isSearching ? (
        <SearchField
          label={search.label}
          hint={search.hint}
          onSearch={search.onSearch}
          initialWords={search.words}
          autoFocus={!isAlwaysOpen && search.words === ""}
          testID={search.testID}
        />
      ) : null}
    </Stack>
  );
}

/**
 * The top of a list's page in the team's new look: how many there are, a line about them and the one gold button. On a
 * phone the search opens from a round button; at a desk it stands in the row under the title (`ListTools`).
 *
 *   <TeamListHeader title="24 open leads" subtitle="Four need a call today." search={search} add={newLead} />
 */
export function TeamListHeader(props: TeamListHeaderProps) {
  const isWide = useLayoutAt("md");
  if (!isWide) return <PhoneHeader {...props} />;
  const { title, subtitle, onBack, add, actions } = props;
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      onBack={onBack}
      actions={
        add || actions ? (
          <>
            {actions}
            {add ? (
              <Button icon={add.icon ?? "plus"} {...add.press} testID={add.testID}>
                {add.label}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    />
  );
}
