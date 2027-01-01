import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import type { View } from "react-native";

import type { useHomesWithoutTravel } from "@ampm/api-client";
import { Button, ListItem, LoadMore, Skeleton, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { StatusMark } from "@/components/status-mark";

/** From so many homes on, finding one by its name is quicker than looking for it. */
const SEARCH_FROM = 8;

export interface HomeToDoRowProps {
  /** "Rao family, 4". */
  readonly title: string;
  readonly line: string | null;
  /** Left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
  /** What a press does, for a screen reader. */
  readonly hint: string;
  /** What is to be done, in gold behind the waiting mark: "Write it down". */
  readonly action?: string | undefined;
  /** What the mouse drags by. */
  readonly ref?: Ref<ComponentRef<typeof View>> | undefined;
  readonly testID: string;
}

/** One home that something is still to be done for (ARooming's "No room yet", ATravel's "Haven’t said yet"). */
export function HomeToDoRow(props: HomeToDoRowProps) {
  const { title, line, onPress, hint, action, ref, testID } = props;
  return (
    <ListItem
      ref={ref ?? null}
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={line ?? undefined}
      trailing={onPress && action ? <StatusMark label={action} tone="danger" /> : undefined}
      onPress={onPress}
      showChevron={onPress !== undefined}
      accessibilityLabel={[title, line].filter(Boolean).join(". ")}
      accessibilityHint={onPress ? hint : undefined}
      testID={testID}
    />
  );
}

/** A list of homes as its hook reads it, page by page. */
type Homes<Home> = Omit<ReturnType<typeof useHomesWithoutTravel>, "items" | "first"> & {
  readonly items: readonly Home[];
};

export interface HomesToDoProps<Home> {
  readonly homes: Homes<Home>;
  /** Why there is none, when there is none. */
  readonly none: string;
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly row: (home: Home) => ReactNode;
  /** Only so many at first, where the page goes on under the list; the others are one press away. */
  readonly atFirst?: number | undefined;
  readonly testID: string;
}

type RowsProps<Home> = Omit<HomesToDoProps<Home>, "onSearch">;

function Rows<Home>({ homes, none, search, row, atFirst, testID }: RowsProps<Home>) {
  const [isOpen, setIsOpen] = useState(false);
  if (homes.isPending) return <Skeleton className="h-40 w-full rounded-md" />;
  if (homes.items.length === 0) {
    return <Text className="text-md">{search ? "No family by that name." : none}</Text>;
  }
  const isShort = atFirst !== undefined && !isOpen && search === "";
  const hidden = isShort ? homes.items.length - atFirst : 0;
  if (hidden > 0) {
    return (
      <>
        <RowList>{homes.items.slice(0, atFirst).map(row)}</RowList>
        <Button
          variant="link"
          size="sm"
          className="self-start"
          onPress={() => setIsOpen(true)}
          testID={`${testID}-all`}
        >
          {homes.hasMore
            ? "Show more homes"
            : `Show ${hidden} more ${hidden === 1 ? "home" : "homes"}`}
        </Button>
      </>
    );
  }
  return (
    <>
      <RowList>{homes.items.map(row)}</RowList>
      <LoadMore
        hasMore={homes.hasMore}
        loading={homes.isLoadingMore}
        failed={homes.loadMoreError}
        onLoadMore={homes.loadMore}
        testID={`${testID}-more`}
      />
    </>
  );
}

/**
 * The homes something is still to be done for, by name: those without a room, or that have not said how they come. A
 * search stands over them once there are many. Its part of the page says what they are, and that they could not be read.
 *
 *   <HomesToDo {...{ homes, search }} none="…" onSearch={setSearch} row={(home) => <HomeToDoRow … />} testID="roomless" />
 */
export function HomesToDo<Home>({ onSearch, ...rest }: HomesToDoProps<Home>) {
  const { homes, search } = rest;
  const isLong = search !== "" || homes.items.length >= SEARCH_FROM;
  return (
    <Stack gap={3}>
      {isLong ? <SearchField label="Find a family" onSearch={onSearch} /> : null}
      <Rows {...rest} />
    </Stack>
  );
}
