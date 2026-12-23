import { useState } from "react";
import { AccessibilityInfo, Animated } from "react-native";

import { motionMs } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { focusRingStyles, groupFocusRingStyles } from "../../lib/surface-styles";
import { SegmentedControl } from "./segmented-control";
import {
  segmentLabelStyles,
  segmentStyles,
  segmentedTrackStyles,
} from "./segmented-control.styles";
import type { SegmentedControlOption, SegmentedControlProps } from "./segmented-control.types";

const HOTEL_TABS: readonly SegmentedControlOption[] = [
  { value: "overview", label: "Overview" },
  { value: "rooms", label: "Rooms" },
  { value: "venues", label: "Venues" },
  { value: "rates", label: "Rates" },
];

type HarnessProps = Omit<SegmentedControlProps, "value" | "onChange"> & {
  readonly initial: string;
};

function Harness({ initial, ...props }: HarnessProps) {
  const [value, setValue] = useState(initial);
  return <SegmentedControl testID="tabs" value={value} onChange={setValue} {...props} />;
}

/** Lays the segments out 80 wide and 4 apart, as the row measures them. */
async function measureSegments(options: readonly SegmentedControlOption[]) {
  for (const [index, option] of options.entries()) {
    const layout = { x: index * 84, y: 0, width: 80, height: 38 };
    await fireEvent(screen.getByTestId(`tabs-${option.value}`), "layout", {
      nativeEvent: { layout },
    });
  }
}

describe("SegmentedControl", () => {
  afterEach(() => jest.restoreAllMocks());

  it("is a named tab list whose selected tab says so", async () => {
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="overview" />,
    );
    // The list stays a container, not one accessibility element (that would merge its tabs into one
    // VoiceOver element), so getByRole does not match it: its role and name are read off the view.
    const list = screen.getByTestId("tabs");
    expect(list).toHaveProp("accessibilityRole", "tablist");
    expect(list).toHaveProp("accessibilityLabel", "Hotel sections");
    expect(list).not.toHaveProp("accessible", true);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: "Overview" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Rooms" })).not.toBeSelected();
  });

  it("selects the tab that is pressed", async () => {
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="overview" />,
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Rates" }));
    expect(screen.getByRole("tab", { name: "Rates" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Overview" })).not.toBeSelected();
  });

  it("does not report the tab that is already selected", async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        accessibilityLabel="Hotel sections"
        options={HOTEL_TABS}
        value="overview"
        onChange={onChange}
      />,
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Overview" }));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("tab", { name: "Venues" }));
    expect(onChange).toHaveBeenCalledWith("venues");
  });

  it("skips a disabled tab and dims its label", async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        accessibilityLabel="Hotel sections"
        options={[...HOTEL_TABS, { value: "menus", label: "Menus", disabled: true }]}
        value="overview"
        onChange={onChange}
      />,
    );
    const menus = screen.getByRole("tab", { name: "Menus" });
    expect(menus).toBeDisabled();
    await fireEvent.press(menus);
    expect(onChange).not.toHaveBeenCalled();
    expect(classes(screen.getByText("Menus").props.className)).toContain("text-muted");
  });

  it("shows a count after the label, spoken without the middle dot", async () => {
    await renderWithProviders(
      <Harness
        accessibilityLabel="Approvals"
        options={[
          { value: "waiting", label: "Waiting", badge: 4 },
          { value: "decided", label: "Decided", badge: 11 },
        ]}
        initial="waiting"
      />,
    );
    expect(screen.getByText(uiCopy.segmentedControl.withBadge("Waiting", 4))).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Waiting, 4" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Decided, 11" })).toBeOnTheScreen();
  });

  it("fills the selected tab with the track's active colour and its ink", async () => {
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="rooms" />,
    );
    // Before the segments are measured, the selected pill paints itself.
    expect(classes(screen.getByTestId("tabs-rooms-pill").props.className)).toContain(
      "bg-track-active",
    );
    expect(classes(screen.getByText("Rooms").props.className)).toContain("text-track-active-ink");
    expect(classes(screen.getByTestId("tabs-rates-pill").props.className)).not.toContain(
      "bg-track-active",
    );
    expect(classes(screen.getByText("Rates").props.className)).toContain("text-primary");
    expect(screen.queryByTestId("tabs-indicator")).toBeNull();
  });

  it("hands the fill to the sliding pill once the segments are measured", async () => {
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="rooms" />,
    );
    await measureSegments(HOTEL_TABS);
    const indicator = await screen.findByTestId("tabs-indicator");
    expect(indicator).toHaveStyle({ width: 80, transform: [{ translateX: 84 }] });
    expect(classes(indicator.props.className)).toEqual(
      expect.arrayContaining(["absolute", "inset-y-0", "rounded-full", "bg-track-active"]),
    );
    expect(classes(screen.getByTestId("tabs-rooms-pill").props.className)).not.toContain(
      "bg-track-active",
    );
    expect(classes(screen.getByText("Rooms").props.className)).toContain("text-track-active-ink");
  });

  it("draws tabs as separate pills, the open one filled with the text colour", async () => {
    await renderWithProviders(
      <Harness
        accessibilityLabel="Hotel record"
        variant="tabs"
        options={HOTEL_TABS}
        initial="rooms"
      />,
    );
    expect(classes(screen.getByTestId("tabs").props.className)).not.toContain("bg-track");
    expect(classes(screen.getByTestId("tabs-rooms-pill").props.className)).toContain("bg-primary");
    expect(classes(screen.getByTestId("tabs-rates-pill").props.className)).toContain("bg-track");
    expect(classes(screen.getByText("Rooms").props.className)).toContain("text-surface");
    expect(classes(screen.getByText("Rates").props.className)).toContain("text-primary");
    await measureSegments(HOTEL_TABS);
    const indicator = await screen.findByTestId("tabs-indicator");
    expect(classes(indicator.props.className)).toEqual(
      expect.arrayContaining(["absolute", "inset-y-0", "bg-primary"]),
    );
  });

  it("slides the pill to the next selection over the base duration", async () => {
    const timing = jest.spyOn(Animated, "timing");
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="overview" />,
    );
    await measureSegments(HOTEL_TABS);
    await screen.findByTestId("tabs-indicator");
    await fireEvent.press(screen.getByRole("tab", { name: "Rates" }));
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 252, duration: motionMs.base }),
    );
    // Still on its way: the jump is for reduced motion only.
    expect(screen.getByTestId("tabs-indicator")).not.toHaveStyle({
      transform: [{ translateX: 252 }],
    });
  });

  it("jumps the pill to the next selection under reduced motion", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderWithProviders(
      <Harness accessibilityLabel="Hotel sections" options={HOTEL_TABS} initial="overview" />,
    );
    await measureSegments(HOTEL_TABS);
    await screen.findByTestId("tabs-indicator");
    const timing = jest.spyOn(Animated, "timing");
    await fireEvent.press(screen.getByRole("tab", { name: "Rates" }));
    expect(screen.getByTestId("tabs-indicator")).toHaveStyle({ transform: [{ translateX: 252 }] });
    expect(timing).not.toHaveBeenCalled();
  });

  it("spans the width and shares it equally when fullWidth", async () => {
    await renderWithProviders(
      <Harness
        accessibilityLabel="Request type"
        fullWidth
        options={[
          { value: "enquiry", label: "Send an enquiry" },
          { value: "demo", label: "Request a demo" },
        ]}
        initial="demo"
      />,
    );
    expect(classes(screen.getByTestId("tabs").props.className)).toContain("self-stretch");
    expect(classes(screen.getByTestId("tabs-enquiry").props.className)).toContain("flex-1");
    // The ends give their room to the words, so four choices fit across a phone.
    const pill = classes(screen.getByTestId("tabs-enquiry-pill").props.className);
    expect(pill).toEqual(expect.arrayContaining(["px-2", "flex-none"]));
    expect(pill).not.toContain("flex-1");
  });

  it("shares the width by the words where one name is longer than the others", async () => {
    await renderWithProviders(
      <Harness
        accessibilityLabel="Parts of your wedding"
        fullWidth
        share="by-label"
        options={[
          { value: "programme", label: "Programme" },
          { value: "vendors", label: "Vendors" },
        ]}
        initial="vendors"
      />,
    );
    const target = classes(screen.getByTestId("tabs-programme").props.className);
    expect(target).toContain("flex-auto");
    expect(target).not.toContain("flex-1");
    const pill = classes(screen.getByTestId("tabs-programme-pill").props.className);
    expect(pill).toEqual(expect.arrayContaining(["px-1.5", "flex-none"]));
  });

  // The pressable is the target itself, so the web (where Pressable has no hitSlop) gets 44 too: a
  // md pill is 44 itself, an sm one 36 with the target's own 4 above and below.
  it.each([
    { size: "md", pill: ["px-4", "min-h-touch"], target: [], height: 44 },
    { size: "sm", pill: ["px-3", "min-h-9"], target: ["-my-1", "py-1"], height: 36 + 2 * 4 },
  ] as const)(
    "makes the $size pressable at least 44 tall",
    async ({ size, pill, target, height }) => {
      await renderWithProviders(
        <Harness accessibilityLabel="Season" size={size} options={HOTEL_TABS} initial="overview" />,
      );
      const tab = screen.getByTestId("tabs-rooms");
      expect(tab).not.toHaveProp("hitSlop");
      expect(classes(tab.props.className)).toEqual(expect.arrayContaining(["group", ...target]));
      expect(classes(screen.getByTestId("tabs-rooms-pill").props.className)).toEqual(
        expect.arrayContaining(["min-w-touch", ...pill]),
      );
      expect(height).toBeGreaterThanOrEqual(44);
    },
  );

  it("draws the track and segments from the tokens", () => {
    expect(classes(segmentedTrackStyles())).toEqual(
      expect.arrayContaining(["flex", "rounded-full", "bg-track", "p-1", "gap-1"]),
    );
    expect(classes(segmentStyles({ selected: true }))).toEqual(
      expect.arrayContaining(["bg-track-active", "rounded-full", "px-4", "py-2", "flex"]),
    );
    // Under the sliding pill the selected segment is clear, so the pill shows through.
    expect(classes(segmentStyles({ selected: true, indicator: true }))).toContain("bg-transparent");
    expect(classes(segmentStyles({ selected: false }))).toContain("web:hover:bg-primary/8");
    expect(classes(segmentStyles({ selected: true }))).not.toContain("web:hover:bg-primary/8");
    // Focus: the ring, on the pill itself on the website and through the 44px target's group in the
    // app.
    expect(classes(segmentStyles())).toEqual(
      expect.arrayContaining([...classes(focusRingStyles), "active:bg-primary/8"]),
    );
    expect(classes(segmentStyles({ nested: true }))).toEqual(
      expect.arrayContaining([
        ...classes(groupFocusRingStyles),
        "group-active:bg-primary/8",
        "web:group-hover:bg-primary/8",
      ]),
    );
    expect(classes(segmentStyles({ nested: true }))).not.toContain("web:focus-visible:shadow-halo");
    expect(classes(segmentLabelStyles({ state: "selected" }))).toEqual(
      expect.arrayContaining(["text-track-active-ink", "font-sans-bold"]),
    );
  });

  it("says when the selected segment is pressed again, for the caller that asks", async () => {
    const onChange = jest.fn();
    const onReselect = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        accessibilityLabel="Hotel pages"
        options={[
          { value: "search", label: "Search" },
          { value: "saved", label: "Saved" },
        ]}
        value="saved"
        onChange={onChange}
        onReselect={onReselect}
      />,
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Saved" }));
    expect(onReselect).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
