import type { ComponentRef, ReactNode, Ref } from "react";
import { Pressable } from "react-native";

import type { useHomesWithoutTravel } from "@ampm/api-client";
import {
  Badge,
  cn,
  focusRingStyles,
  LoadMore,
  pressableRowStyles,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";

/** From so many homes on, finding one by its name is quicker than looking for it. */
const SEARCH_FROM = 8;

export interface HomeRowProps {
  /** "Rao family, 4". */
  readonly title: string;
  readonly line: string | null;
  /** Left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
  /** What a press does, for a screen reader. */
  readonly hint: string;
  /** What the mouse drags by. */
  readonly ref?: Ref<ComponentRef<typeof Pressable>> | undefined;
  readonly testID: string;
}

/** One home that something is still to be done for. */
export function HomeRow({ title, line, onPress, hint, ref, testID }: HomeRowProps) {
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[title, line].filter(Boolean).join(". ")}
      accessibilityHint={onPress ? hint : undefined}
      className={cn("rounded-xl px-2 py-3", onPress && pressableRowStyles, focusRingStyles)}
      testID={testID}
    >
      <Text weight="extrabold" numberOfLines={2}>
        {title}
      </Text>
      {line ? (
        <Text tone="muted" numberOfLines={2} className="text-md">
          {line}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A list of homes as its hook reads it, page by page. */
type Homes<Home> = Omit<ReturnType<typeof useHomesWithoutTravel>, "items" | "first"> & {
  readonly items: readonly Home[];
};

export interface HomesPanelProps<Home> {
  readonly title: string;
  readonly homes: Homes<Home>;
  /** How many people wait, whatever is searched for. */
  readonly count: number | undefined;
  /** Why there is none, when there is none. */
  readonly none: string;
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly row: (home: Home) => ReactNode;
  /** Beside the search, over the rows. */
  readonly tools?: ReactNode;
  /** How to go on, under the rows. */
  readonly children?: ReactNode;
  readonly testID: string;
}

function HomeRows<Home extends { readonly household: { readonly id: string } }>({
  homes,
  none,
  search,
  row,
  testID,
}: Pick<HomesPanelProps<Home>, "homes" | "none" | "search" | "row" | "testID">) {
  if (homes.isPending) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (homes.items.length === 0) {
    return <Text tone="muted">{search ? "No family by that name." : none}</Text>;
  }
  return (
    <Stack>
      <RowList>{homes.items.map(row)}</RowList>
      <LoadMore
        hasMore={homes.hasMore}
        loading={homes.isLoadingMore}
        failed={homes.loadMoreError}
        onLoadMore={homes.loadMore}
        testID={`${testID}-more`}
      />
    </Stack>
  );
}

/**
 * The homes something is still to be done for, by name, with how many people that is: those without a room, or that have
 * not said how they come.
 *
 *   <HomesPanel title="No room yet" {...{ homes, count, none, search }} onSearch={setSearch} row={…} testID="roomless" />
 */
export function HomesPanel<Home extends { readonly household: { readonly id: string } }>(
  props: HomesPanelProps<Home>,
) {
  const { title, homes, count, search, onSearch, tools, children, testID } = props;
  if (homes.isError) {
    return <SectionError title={title} error={homes.error} onRetry={homes.refetch} />;
  }
  const isLong = search !== "" || homes.items.length >= SEARCH_FROM;
  return (
    <Panel title={title} trailing={<Badge size="md" count={count} max={999} />} testID={testID}>
      {tools}
      {isLong ? <SearchField label="Find a family" onSearch={onSearch} /> : null}
      <HomeRows {...props} />
      {children}
    </Panel>
  );
}
