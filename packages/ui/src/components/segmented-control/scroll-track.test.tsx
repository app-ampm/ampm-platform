import { useState } from "react";
import { Dimensions } from "react-native";

import { uiCopy } from "../../copy";
import { act, classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { SegmentedControl } from "./segmented-control";
import { stripArrowGroundStyles, stripArrowStyles } from "./segmented-control.styles";
import { centredScrollX, hiddenEdges, pagedScrollX } from "./use-scroll-strip";

const HOTEL_TABS = [
  { value: "overview", label: "Overview" },
  { value: "rooms", label: "Rooms" },
  { value: "venues", label: "Venues" },
  { value: "rates", label: "Rates" },
];

function HotelTabs({ initial }: { readonly initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <SegmentedControl
      accessibilityLabel="Hotel sections"
      scrollable
      options={HOTEL_TABS}
      value={value}
      onChange={setValue}
      testID="tabs"
    />
  );
}

describe("a scrolling strip", () => {
  it("scrolls inside a full-width track when scrollable", async () => {
    await renderWithProviders(<HotelTabs initial="rates" />);
    const strip = screen.getByTestId("tabs");
    expect(strip).toHaveProp("accessibilityRole", "tablist");
    expect(strip).toHaveProp("horizontal", true);
    expect(classes(strip.props.className)).toEqual(
      expect.arrayContaining(["rounded-md", "native:overflow-hidden"]),
    );
    // In a browser a plain overflow-hidden turns off the scroll view's own sideways scrolling, and a
    // phone could not reach a hotel's Rates tab.
    expect(classes(strip.props.className)).not.toContain("overflow-hidden");
    expect(screen.getByRole("tab", { name: "Rates" })).toBeSelected();
  });

  it("scrolls any strip once the text is large, rather than cut its words", async () => {
    const strip = (
      <SegmentedControl
        accessibilityLabel="Hotel sections"
        options={HOTEL_TABS}
        value="rates"
        onChange={() => {}}
        testID="tabs"
      />
    );
    const sizes = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
    const { rerender } = await renderWithProviders(strip);
    expect(screen.getByTestId("tabs")).not.toHaveProp("horizontal");
    await act(() => Dimensions.set({ ...sizes, window: { ...sizes.window, fontScale: 1.9 } }));
    await rerender(strip);
    expect(screen.getByTestId("tabs")).toHaveProp("horizontal", true);
    await act(() => Dimensions.set(sizes));
  });

  it("shows an arrow only at an end that hides segments", async () => {
    await renderWithProviders(<HotelTabs initial="overview" />);
    // Hidden from screen readers, which swipe through the tabs themselves.
    const arrow = (side: string) =>
      screen.queryByTestId(`tabs-arrow-${side}`, { includeHiddenElements: true });
    const strip = screen.getByTestId("tabs");
    const scrolled = (x: number) =>
      fireEvent(strip, "scroll", { nativeEvent: { contentOffset: { x, y: 0 } } });
    expect(arrow("start")).toBeNull();
    expect(arrow("end")).toBeNull();

    // A phone's row: Rates is 68 past the end.
    await fireEvent(strip, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 302 } } });
    await fireEvent(strip, "contentSizeChange", 370, 48);
    expect(arrow("start")).toBeNull();
    expect(arrow("end")).toHaveProp("accessibilityLabel", uiCopy.segmentedControl.arrow.end);
    expect(screen.queryByTestId("tabs-arrow-end")).toBeNull();

    await scrolled(30);
    expect(arrow("start")).toBeOnTheScreen();
    expect(arrow("end")).toBeOnTheScreen();
    await scrolled(68);
    expect(arrow("start")).toBeOnTheScreen();
    expect(arrow("end")).toBeNull();

    // A tablet's width: everything fits, whatever was scrolled before.
    await fireEvent(strip, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 600 } } });
    expect(arrow("start")).toBeNull();
    expect(arrow("end")).toBeNull();
  });

  it("moves a strip most of its width along, and never past its ends", () => {
    expect(pagedScrollX({ offset: 0, viewport: 700, content: 1500 }, 1)).toBe(490);
    expect(pagedScrollX({ offset: 490, viewport: 700, content: 1500 }, 1)).toBe(800);
    expect(pagedScrollX({ offset: 490, viewport: 700, content: 1500 }, -1)).toBe(0);
    expect(pagedScrollX({ offset: 0, viewport: 700, content: 600 }, 1)).toBe(0);
    // The track's own padding and a browser's fraction of a pixel hide nothing.
    expect(hiddenEdges({ offset: 797.5, viewport: 700, content: 1500 })).toEqual({
      start: true,
      end: false,
    });
    expect(hiddenEdges({ offset: 0, viewport: 0, content: 1500 })).toEqual({
      start: false,
      end: false,
    });
  });

  it("centres the selected segment of a scrolling strip, never before its start", () => {
    expect(centredScrollX({ x: 300, width: 80 }, 200)).toBe(240);
    expect(centredScrollX({ x: 4, width: 92 }, 354)).toBe(0);
    expect(centredScrollX(undefined, 354)).toBeNull();
    expect(centredScrollX({ x: 300, width: 80 }, 0)).toBeNull();
  });

  it("stands the arrow on the track's own ground, and on the page's where there is no track", () => {
    expect(classes(stripArrowGroundStyles({ variant: "pill" }))).toEqual(
      expect.arrayContaining(["rounded-md", "bg-track"]),
    );
    for (const variant of ["tabs", "nav"] as const) {
      const ground = classes(stripArrowGroundStyles({ variant }));
      expect(ground).toContain("bg-surface");
      expect(ground).not.toContain("rounded-md");
    }
  });

  it("puts the fade between the words and the arrow, at either end", () => {
    expect(classes(stripArrowStyles({ side: "start" }))).toContain("flex-row-reverse");
    expect(classes(stripArrowStyles({ side: "end" }))).toContain("flex-row");
  });
});
