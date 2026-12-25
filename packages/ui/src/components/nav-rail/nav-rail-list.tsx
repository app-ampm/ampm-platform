import { useCallback, useEffect, useRef } from "react";
import { ScrollView, View, type LayoutChangeEvent } from "react-native";

import { cn } from "../../lib/cn";
import { SCROLL_THROTTLE_MS } from "../segmented-control/use-scroll-strip";
import { NavRailEntry, NavRailPageLink, type NavRailItem, type NavRailPage } from "./nav-rail-item";
import { NavRailMore } from "./nav-rail-more";
import { navRailDividerStyles, type NavRailTone } from "./nav-rail.styles";
import { useRailScroll, type RailSlot } from "./use-rail-scroll";

function part(testID: string | undefined, name: string): string | undefined {
  return testID ? `${testID}-${name}` : undefined;
}

function spokenLabel(item: NavRailItem, badgeLabel: (count: number) => string): string {
  const parts = [item.label];
  if (item.count !== undefined) parts.push(String(item.count));
  if (item.badge !== undefined && item.badge > 0) parts.push(badgeLabel(item.badge));
  return parts.join(", ");
}

interface AreaPagesProps {
  readonly pages: ReadonlyArray<NavRailPage>;
  readonly activePageKey: string | undefined;
  readonly onSelectPage: (key: string) => void;
  /** Told where the open page is, down the whole list. */
  readonly onOpenPage: (slot: RailSlot) => void;
  readonly testID: string | undefined;
}

/** Knows where each page of the open area is down the list, and tells it for the one that is open. */
function useOpenPageSlot(activePageKey: string | undefined, onOpenPage: (slot: RailSlot) => void) {
  const groupY = useRef<number | null>(null);
  const slots = useRef(new Map<string, RailSlot>());
  const tell = useCallback(() => {
    const slot = activePageKey === undefined ? undefined : slots.current.get(activePageKey);
    if (slot && groupY.current !== null) onOpenPage({ ...slot, y: groupY.current + slot.y });
  }, [activePageKey, onOpenPage]);
  useEffect(tell, [tell]);
  return {
    onGroupLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      groupY.current = nativeEvent.layout.y;
      tell();
    },
    onPageLayout: (key: string, { nativeEvent }: LayoutChangeEvent) => {
      slots.current.set(key, { y: nativeEvent.layout.y, height: nativeEvent.layout.height });
      tell();
    },
  };
}

/** The open area's own pages, under it. */
function AreaPages({ pages, activePageKey, onSelectPage, onOpenPage, testID }: AreaPagesProps) {
  const { onGroupLayout, onPageLayout } = useOpenPageSlot(activePageKey, onOpenPage);
  return (
    <View className="pb-2" onLayout={onGroupLayout}>
      {pages.map((page) => (
        <NavRailPageLink
          key={page.key}
          page={page}
          active={page.key === activePageKey}
          onSelect={onSelectPage}
          onLayout={(event) => onPageLayout(page.key, event)}
          testID={part(testID, `page-${page.key}`)}
        />
      ))}
    </View>
  );
}

export interface NavRailListProps {
  readonly items: ReadonlyArray<NavRailItem>;
  readonly activeKey: string;
  readonly onSelect: (key: string) => void;
  readonly activePageKey: string | undefined;
  readonly onSelectPage: ((key: string) => void) | undefined;
  readonly collapsed: boolean;
  readonly badgeLabel: (count: number) => string;
  readonly tone: NavRailTone | undefined;
  readonly testID: string | undefined;
}

interface AreaProps extends Omit<NavRailListProps, "items" | "activeKey" | "tone"> {
  readonly item: NavRailItem;
  readonly active: boolean;
  readonly onOpenPage: (slot: RailSlot) => void;
}

/** One area, the line above it where a group starts, and its pages while it is open and the menu wide. */
function Area({ item, active, collapsed, badgeLabel, testID, onOpenPage, ...on }: AreaProps) {
  const pages = active && !collapsed ? item.pages : undefined;
  return (
    <>
      {item.startsGroup ? <View className={navRailDividerStyles({ collapsed })} /> : null}
      <NavRailEntry
        item={item}
        active={active}
        collapsed={collapsed}
        spoken={spokenLabel(item, badgeLabel)}
        onSelect={on.onSelect}
        testID={part(testID, item.key)}
      />
      {pages?.length && on.onSelectPage ? (
        <AreaPages
          pages={pages}
          activePageKey={on.activePageKey}
          onSelectPage={on.onSelectPage}
          onOpenPage={onOpenPage}
          testID={testID}
        />
      ) : null}
    </>
  );
}

/**
 * Room for a row's focus ring, which a scrolling list would cut: the margins and the padding within cancel out. Only
 * in the team's new menu: a list moved so draws its icons a hair differently, and today's menu stays as it is.
 */
const RING_ROOM = { around: "-mx-2 -mt-1.5", within: "px-2 pt-1.5" } as const;

/**
 * The areas. The list grows to push the footer down in a full-height rail, shrinks and scrolls when
 * space runs out, and takes its content's height when the parent has none (flex-1 would collapse it).
 * Longer than the window, it opens with the page you are on in view, and an arrow stands at each end
 * that hides some, as on a strip of tabs.
 */
export function NavRailList({ items, activeKey, tone, testID, ...area }: NavRailListProps) {
  const { scroll, edges, page, onOpenPage, ...list } = useRailScroll();
  const hasRingRoom = tone === "surface";
  return (
    <View className="relative shrink grow">
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={SCROLL_THROTTLE_MS}
        // Scroll padding: a row the Tab key moves to stops clear of the arrows.
        className={cn("shrink grow web:scroll-py-11", hasRingRoom && RING_ROOM.around)}
        contentContainerClassName={cn("gap-0.5", hasRingRoom && RING_ROOM.within)}
        testID={part(testID, "list")}
        {...list}
      >
        {items
          .filter(({ isAtFoot }) => !isAtFoot)
          .map((item) => (
            <Area
              key={item.key}
              item={item}
              active={item.key === activeKey}
              onOpenPage={onOpenPage}
              testID={testID}
              {...area}
            />
          ))}
      </ScrollView>
      <NavRailMore edges={edges} onPage={page} tone={tone} testID={testID} />
    </View>
  );
}

/** The areas under the list, which never scroll away: Settings, in the team's narrow menu. */
export function NavRailFoot({
  items,
  activeKey,
  onSelect,
  collapsed,
  badgeLabel,
  testID,
}: Omit<NavRailListProps, "tone">) {
  return items
    .filter(({ isAtFoot }) => isAtFoot)
    .map((item) => (
      <NavRailEntry
        key={item.key}
        item={item}
        active={item.key === activeKey}
        collapsed={collapsed}
        spoken={spokenLabel(item, badgeLabel)}
        onSelect={onSelect}
        testID={part(testID, item.key)}
      />
    ));
}
