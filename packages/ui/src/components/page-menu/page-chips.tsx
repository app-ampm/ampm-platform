import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, type LayoutChangeEvent } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { createTabPositions, type TabSlot } from "../../lib/tab-positions";
import { pagePress } from "../link/page-press";
import { StripArrows } from "../segmented-control/strip-arrows";
import { SCROLL_THROTTLE_MS, useScrollStrip } from "../segmented-control/use-scroll-strip";
import { Text } from "../text";
import { PageCounts, spokenPage } from "./page-menu-counts";
import { pageChipApartStyles, pageChipStyles } from "./page-menu.styles";
import type { PageMenuItem, PageMenuProps } from "./page-menu.types";

interface PageChipProps extends Pick<PageMenuProps, "onSelect" | "testID"> {
  readonly page: PageMenuItem;
  readonly active: boolean;
  readonly onLayout: (event: LayoutChangeEvent) => void;
}

function PageChip({ page, active, onSelect, onLayout, testID }: PageChipProps) {
  return (
    <>
      {page.isApart ? <View className={pageChipApartStyles} /> : null}
      <Pressable
        {...pagePress({ href: page.href, onPress: () => onSelect(page.key) })}
        accessibilityLabel={spokenPage(page)}
        accessibilityState={{ selected: active }}
        {...(active ? { "aria-current": "page" as const } : {})}
        onLayout={onLayout}
        className={pageChipStyles({ active })}
        testID={testID ? `${testID}-${page.key}` : undefined}
      >
        <Text weight="bold" tone={active ? "onHighlight" : "primary"} numberOfLines={1}>
          {page.label}
        </Text>
        <PageCounts page={page} isOnHighlight={active} />
      </Pressable>
    </>
  );
}

/**
 * Keeps the chip of the page that shows in the middle of the row: when it is laid out, when it changes, and when the
 * row gets longer, since a count that comes on one chip pushes the ones after it along.
 */
function useOpenChip(activeKey: string, centre: (slot: TabSlot) => void) {
  const [positions] = useState(createTabPositions);
  const slots = useRef(new Map<string, TabSlot>());
  const show = useCallback(() => {
    const slot = positions.read()[activeKey] ?? slots.current.get(activeKey);
    if (slot) centre(slot);
  }, [activeKey, centre, positions]);
  useEffect(show, [show]);
  const onChipLayout = (key: string, event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    positions.remember(key, event);
    slots.current.set(key, { x, width });
    if (key === activeKey) show();
  };
  return { show, onChipLayout };
}

/**
 * The second step of the team's menu where a list has no room, on a phone and a tablet: the pages of the place
 * that is open, in one row that scrolls sideways when it is longer than its place. The page that shows is a peacock
 * pill, kept in view; an arrow stands at each end that hides some.
 *
 *   <PageChips
 *     place="Clients"
 *     pages={[{ key: "/leads", label: "Leads", href: "/leads" }, …]}
 *     activeKey="/leads"
 *     onSelect={(href) => router.navigate(href)}
 *   />
 */
export function PageChips({ place, pages, activeKey, onSelect, className, testID }: PageMenuProps) {
  const { scroll, edges, page: turn, row, onViewportLayout, ...strip } = useScrollStrip();
  const { show, onChipLayout } = useOpenChip(activeKey, row.onSelectedFrame);
  return (
    <View
      role="navigation"
      accessibilityLabel={uiCopy.pageMenu.label(place)}
      className={cn("relative shrink", className)}
      testID={testID}
    >
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={SCROLL_THROTTLE_MS}
        // The padding a browser keeps clear as it scrolls: a chip the Tab key moves to stops short of an arrow.
        className="grow-0 web:scroll-px-12"
        // 4 above and below keep the focus ring, which a sideways scroll would clip.
        contentContainerClassName="gap-1 py-1"
        testID={testID ? `${testID}-row` : undefined}
        onLayout={onViewportLayout}
        {...strip}
        onContentSizeChange={(length) => {
          strip.onContentSizeChange(length);
          show();
        }}
      >
        {pages.map((page) => (
          <PageChip
            key={page.key}
            page={page}
            active={page.key === activeKey}
            onSelect={onSelect}
            onLayout={(event) => onChipLayout(page.key, event)}
            testID={testID}
          />
        ))}
      </ScrollView>
      <StripArrows edges={edges} variant="nav" onPage={turn} testID={testID} />
    </View>
  );
}
