import { Fragment } from "react";
import { Pressable, ScrollView, View, type LayoutChangeEvent } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { pagePress, type PressTarget } from "../link/page-press";
import { NavRailMore } from "../nav-rail/nav-rail-more";
import { useRailScroll, type RailSlot } from "../nav-rail/use-rail-scroll";
import { SCROLL_THROTTLE_MS } from "../segmented-control/use-scroll-strip";
import { Text } from "../text";
import { PageCounts, spokenPage } from "./page-menu-counts";
import {
  pageListApartStyles,
  pageListGroupStyles,
  pageListHeaderStyles,
  pageListNameStyles,
  pageListRowStyles,
  pageListStyles,
} from "./page-menu.styles";
import type { PageMenuItem, PageMenuProps } from "./page-menu.types";

/** The list one step up: "All weddings", over the pages of one of them. */
export interface PageListParent extends PressTarget {
  readonly label: string;
}

export interface PageListProps extends PageMenuProps {
  /** For the pages of one record: the way back to them all, over its name. */
  readonly parent?: PageListParent | undefined;
  /** Shows the button that hides the list, for a page that wants the room; called when pressed. */
  readonly onHide?: (() => void) | undefined;
}

const part = (testID: string | undefined, name: string) =>
  testID ? `${testID}-${name}` : undefined;

interface PageRowProps extends Pick<PageListProps, "onSelect" | "testID"> {
  readonly page: PageMenuItem;
  readonly active: boolean;
  /** Told where the open page is down the list. */
  readonly onOpenPage: (slot: RailSlot) => void;
}

function PageRow({ page, active, onSelect, onOpenPage, testID }: PageRowProps) {
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => onOpenPage(nativeEvent.layout);
  return (
    <Pressable
      {...pagePress({ href: page.href, onPress: () => onSelect(page.key) })}
      accessibilityLabel={spokenPage(page)}
      accessibilityState={{ selected: active }}
      {...(active ? { "aria-current": "page" as const, onLayout } : {})}
      className={pageListRowStyles({ active })}
      testID={part(testID, page.key)}
    >
      <Text
        weight={active ? "extrabold" : "semibold"}
        tone={active ? "primary" : "body"}
        numberOfLines={2}
        className="flex-1 text-md leading-5"
      >
        {page.label}
      </Text>
      <PageCounts page={page} />
    </Pressable>
  );
}

function GroupName({ children }: { readonly children: string | undefined }) {
  if (children === undefined) return null;
  return (
    <Text variant="caption" tone="muted" className={pageListGroupStyles}>
      {children}
    </Text>
  );
}

/** The name of the group a page opens, where it is the first of its group. */
function groupOver(pages: readonly PageMenuItem[], index: number): string | undefined {
  const group = pages[index]?.group;
  return group === pages[index - 1]?.group ? undefined : group;
}

type RowsProps = Pick<PageListProps, "pages" | "activeKey" | "onSelect" | "testID">;

/** The pages, with a name over each group, and an arrow at each end that hides some. */
function PageRows({ pages, activeKey, onSelect, testID }: RowsProps) {
  const { scroll, edges, page: turn, onOpenPage, ...list } = useRailScroll();
  return (
    <View className="relative shrink grow">
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={SCROLL_THROTTLE_MS}
        // Scroll padding: a row the Tab key moves to stops clear of the arrows. The margin and the padding at the top
        // cancel out: room for the first row's focus ring.
        className="-mt-1.5 shrink grow web:scroll-py-11"
        contentContainerClassName="px-3 pt-1.5"
        testID={part(testID, "list")}
        {...list}
      >
        {pages.map((page, index) => (
          <Fragment key={page.key}>
            {page.isApart ? <View className={pageListApartStyles} /> : null}
            <GroupName>{groupOver(pages, index)}</GroupName>
            <PageRow
              page={page}
              active={page.key === activeKey}
              onSelect={onSelect}
              onOpenPage={onOpenPage}
              testID={testID}
            />
          </Fragment>
        ))}
      </ScrollView>
      <NavRailMore edges={edges} onPage={turn} tone="surface" testID={testID} />
    </View>
  );
}

function PlaceName({ children }: { readonly children: string }) {
  return (
    <Text weight="extrabold" numberOfLines={2} className="shrink text-lg">
      {children}
    </Text>
  );
}

/** The place's name, or the way back to all of its records over the name of the one that is open. */
function ListHeader({
  place,
  parent,
  onHide,
  testID,
}: Pick<PageListProps, "place" | "parent" | "onHide" | "testID">) {
  const hide = onHide ? (
    <Button
      variant="ghost"
      size="sm"
      icon="panel-close"
      accessibilityLabel={uiCopy.pageMenu.hide}
      onPress={onHide}
      testID={part(testID, "hide")}
    />
  ) : null;
  if (!parent) {
    return (
      <View className={pageListHeaderStyles}>
        <PlaceName>{place}</PlaceName>
        {hide}
      </View>
    );
  }
  const { label, ...up } = parent;
  return (
    <>
      <View className={pageListHeaderStyles}>
        <Button variant="link" size="sm" icon="arrow-left" {...up} testID={part(testID, "parent")}>
          {label}
        </Button>
        {hide}
      </View>
      <View className={pageListNameStyles}>
        <PlaceName>{place}</PlaceName>
      </View>
    </>
  );
}

/**
 * The second step of the team's menu on a wide window: the pages of the place that is open, beside the narrow
 * rail of places. Presentational: the app passes the pages the person's role opens and navigates in
 * `onSelect`. Longer than the window, it opens with the page that shows in view and has an arrow at each end that
 * hides some, as the rail has. For one record's pages, `parent` is the way back to all of them.
 *
 *   <PageList
 *     place="Clients"
 *     pages={[{ key: "/leads", label: "Leads", href: "/leads", badge: 3 }, …]}
 *     activeKey="/leads"
 *     onSelect={(href) => router.navigate(href)}
 *     onHide={() => setHidden(true)}
 *   />
 */
export function PageList({ place, parent, onHide, className, testID, ...rows }: PageListProps) {
  return (
    <View
      role="navigation"
      accessibilityLabel={uiCopy.pageMenu.label(place)}
      className={cn(pageListStyles, className)}
      testID={testID}
    >
      <ListHeader place={place} parent={parent} onHide={onHide} testID={testID} />
      <PageRows {...rows} testID={testID} />
    </View>
  );
}
