import { createRef, type ComponentRef } from "react";
import type { Pressable } from "react-native";

import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { focusRingStyles, groupFocusRingStyles } from "../../lib/surface-styles";
import { FilterChip } from "./filter-chip";
import { filterChipLabelStyles, filterChipStyles } from "./filter-chip.styles";

describe("FilterChip", () => {
  it("is a button named by its label that reports presses", async () => {
    const onPress = jest.fn();
    await renderWithProviders(<FilterChip label="Heritage" onPress={onPress} />);
    const chip = screen.getByRole("button", { name: "Heritage" });
    expect(chip).not.toBeSelected();
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("exposes the selected state and fills a view brown with a gold line", async () => {
    await renderWithProviders(<FilterChip label="Old rates" selected testID="chip" />);
    const chip = screen.getByRole("button", { name: "Old rates" });
    expect(chip).toBeSelected();
    expect(chip.props["aria-pressed"]).toBe(true);
    expect(classes(screen.getByTestId("chip-pill").props.className)).toEqual(
      expect.arrayContaining(["bg-highlight", "border-brand"]),
    );
    expect(classes(screen.getByText("Old rates").props.className)).toContain("text-highlight-ink");
  });

  // Several filters can be on, so each says so with a tick as well as its colour.
  it("turns a filter that is on peacock, with a tick", async () => {
    const ticks = () => JSON.stringify(screen.toJSON()).match(/RNSVGPath/g)?.length ?? 0;
    await renderWithProviders(<FilterChip kind="filter" label="Lake view" testID="chip" />);
    expect(ticks()).toBe(0);
    await renderWithProviders(
      <FilterChip kind="filter" label="Lake view" selected testID="chip" />,
    );
    expect(ticks()).toBeGreaterThan(0);
    expect(classes(screen.getByTestId("chip-pill").props.className)).toContain("bg-highlight");
    expect(classes(screen.getByText("Lake view").props.className)).toContain("text-highlight-ink");
  });

  it.each(["mehendi", "haldi", "sangeet", "wedding"] as const)(
    "turns a chip for %s that function's colour while it is on, an outline while it is off",
    async (of) => {
      const pill = () => classes(screen.getByTestId("chip-pill").props.className);
      const { rerender } = await renderWithProviders(
        <FilterChip kind="filter" of={of} label="Asked for" testID="chip" />,
      );
      expect(pill()).toEqual(expect.arrayContaining(["border-field-line", "bg-transparent"]));
      await rerender(<FilterChip kind="filter" of={of} label="Asked for" selected testID="chip" />);
      expect(screen.getByRole("button", { name: "Asked for" })).toBeSelected();
      expect(pill()).toContain(`bg-function-${of}`);
      expect(pill()).not.toContain("bg-highlight");
      expect(classes(screen.getByText("Asked for").props.className)).toContain(
        `text-function-${of}-ink`,
      );
    },
  );

  it("draws a chip that is off as a line, with a hover tint", async () => {
    await renderWithProviders(<FilterChip label="Palace" testID="chip" />);
    expect(classes(screen.getByTestId("chip-pill").props.className)).toEqual(
      expect.arrayContaining([
        "border-strong",
        "bg-transparent",
        "rounded-full",
        "min-h-touch",
        // The target around the pill takes the pointer and the press; the pill follows its group.
        "web:group-hover:bg-surface-inset",
        "group-active:bg-surface-inset",
      ]),
    );
    expect(classes(screen.getByText("Palace").props.className)).toContain("text-primary");
  });

  it("blocks presses and goes quiet when disabled", async () => {
    const onPress = jest.fn();
    await renderWithProviders(<FilterChip label="300+" disabled onPress={onPress} testID="chip" />);
    const chip = screen.getByRole("button", { name: "300+" });
    expect(chip).toBeDisabled();
    await fireEvent.press(chip);
    expect(onPress).not.toHaveBeenCalled();
    expect(classes(screen.getByTestId("chip-pill").props.className)).toContain("border-subtle");
    expect(classes(screen.getByText("300+").props.className)).toContain("text-muted");
  });

  it("shows a count after the label and reads it out", async () => {
    await renderWithProviders(<FilterChip label="Filters" icon="sliders" count={2} />);
    expect(screen.getByText("Filters")).toBeOnTheScreen();
    expect(classes(screen.getByText("2").props.className)).toContain("text-muted");
    expect(screen.getByRole("button", { name: "Filters, 2" })).toBeOnTheScreen();
  });

  // The pressable is the target, so the web (where Pressable has no hitSlop) gets 44 too: a view is
  // 44 itself; a filter is 36 and its target adds 4 above and below.
  it("makes the pressable at least 44 tall, with the focus ring on the pill", async () => {
    await renderWithProviders(<FilterChip kind="filter" label="Heritage" testID="chip" />);
    const chip = screen.getByRole("button", { name: "Heritage" });
    expect(chip).not.toHaveProp("hitSlop");
    expect(classes(chip.props.className)).toEqual(
      expect.arrayContaining(["group", "-my-1", "py-1", "web:outline-none"]),
    );
    expect(classes(screen.getByTestId("chip-pill").props.className)).toEqual(
      expect.arrayContaining(["min-w-touch", "min-h-9", ...classes(groupFocusRingStyles)]),
    );
    expect(classes(filterChipStyles({ kind: "view" }))).toContain("min-h-touch");
  });

  // One wedding function of several, at the top of a function's page.
  it("marks a view of a function while it is off, and is chosen like any other while it is on", async () => {
    await renderWithProviders(
      <>
        <FilterChip of="haldi" label="Haldi" testID="off" />
        <FilterChip of="other" label="Farewell brunch" selected testID="on" />
      </>,
    );
    expect(classes(screen.getByTestId("off-pill").props.className)).toContain("bg-transparent");
    const on = classes(screen.getByTestId("on-pill").props.className);
    expect(on).toEqual(expect.arrayContaining(["bg-highlight", "border-brand"]));
    expect(classes(screen.getByText("Farewell brunch").props.className)).toContain(
      "text-highlight-ink",
    );
    expect(screen.getByRole("button", { name: "Farewell brunch" })).toBeSelected();
  });

  it("has no hover tint while disabled, and keeps its weight in every state", () => {
    expect(filterChipStyles({ selected: true, disabled: true })).not.toContain("hover:");
    expect(filterChipLabelStyles()).toContain("font-sans-semibold");
  });

  it("is one focusable element on the website: its own hover, press and focus ring", () => {
    expect(classes(filterChipStyles())).toEqual(
      expect.arrayContaining([
        "web:hover:bg-surface-inset",
        "active:bg-surface-inset",
        ...classes(focusRingStyles),
      ]),
    );
    expect(filterChipStyles()).not.toContain("group-");
  });

  it("forwards its ref to the pressable", async () => {
    const ref = createRef<ComponentRef<typeof Pressable>>();
    await renderWithProviders(<FilterChip ref={ref} label="Heritage" />);
    expect(ref.current).not.toBeNull();
  });
});
