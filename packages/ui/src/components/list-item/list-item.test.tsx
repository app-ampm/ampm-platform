import { createRef, type ComponentRef } from "react";
import { Dimensions, Text, type View } from "react-native";

import { act, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { StatusChip } from "../status-chip";
import { ListItem, type ListItemProps } from "./list-item";
import { listItemStyles } from "./list-item.styles";

describe("ListItem", () => {
  it("shows the title, subtitle and meta, and is not a button without onPress", async () => {
    await renderWithProviders(
      <ListItem
        title="Bagh Mahal Retreat"
        subtitle="Asked the property on 4 Nov"
        meta="12 to 14 February 2027 · 300 GUESTS"
        testID="row"
      />,
    );
    expect(screen.getByText("Bagh Mahal Retreat").props.numberOfLines).toBe(1);
    expect(screen.getByText("Asked the property on 4 Nov").props.className).toContain("text-body");
    expect(screen.getByText("12 to 14 February 2027 · 300 GUESTS").props.className).toContain(
      "tabular-nums",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("row").props.className).not.toContain("min-h-touch");
  });

  it("is a button with onPress, named by its content or its label", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <>
        <ListItem title="Raj Niwas Palace" subtitle="Udaipur" onPress={onPress} />
        <ListItem
          title="ENQ-0418"
          accessibilityLabel="Enquiry 0418, Ananya Sharma"
          onPress={onPress}
        />
      </>,
    );
    await fireEvent.press(screen.getByRole("button", { name: /Raj Niwas Palace/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Enquiry 0418, Ananya Sharma" }));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("renders the leading thumbnail, the trailing chip and the chevron", async () => {
    await renderWithProviders(
      <ListItem
        title="Aravalli Lake Resort"
        leading={<Text>thumb</Text>}
        trailing={<Text>Submitted</Text>}
        showChevron
        testID="row"
      />,
    );
    // The thumbnail repeats what the title says, so screen readers skip it; the chip is read.
    expect(screen.queryByText("thumb")).toBeNull();
    expect(screen.getByText("thumb", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("Submitted")).toBeOnTheScreen();
    expect(screen.getByTestId("row-chevron", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("gives a sentence two lines and sets a time beside its first", async () => {
    const row = (props: Pick<ListItemProps, "titleLines" | "trailingAlign">) => (
      <ListItem title="Your enquiry moved" trailing={<Text>07:05</Text>} {...props} />
    );
    const { rerender } = await renderWithProviders(row({}));
    const trailing = () => String(screen.getByText("07:05").parent?.props.className);
    expect(screen.getByText("Your enquiry moved").props.numberOfLines).toBe(1);
    expect(trailing()).not.toContain("self-start");
    await rerender(row({ titleLines: 2, trailingAlign: "start" }));
    expect(screen.getByText("Your enquiry moved").props.numberOfLines).toBe(2);
    expect(trailing()).toContain("self-start");
  });

  it("gives a subtitle that names what is waited for four lines instead of two", async () => {
    const words = "Meera, Rohan, Savitri and Aarush Kapoor haven’t left yet";
    const row = (subtitleLines?: 4) => (
      <ListItem title="Every guest has left" subtitle={words} subtitleLines={subtitleLines} />
    );
    const { rerender } = await renderWithProviders(row());
    expect(screen.getByText(words).props.numberOfLines).toBe(2);
    await rerender(row(4));
    expect(screen.getByText(words).props.numberOfLines).toBe(4);
  });

  it("puts a footer under the text, inside the text block", async () => {
    await renderWithProviders(
      <ListItem
        title="About Lake Pavilion"
        footer={<StatusChip label="Waiting" tone="warning" />}
      />,
    );
    expect(screen.getByText("About Lake Pavilion")).toBeOnTheScreen();
    expect(screen.getByText("Waiting")).toBeOnTheScreen();
  });

  it("maps the flat and plain tones to tokens", async () => {
    await renderWithProviders(
      <>
        <ListItem title="Flat" testID="flat" />
        <ListItem title="Plain" tone="plain" testID="plain" />
      </>,
    );
    const flat = screen.getByTestId("flat").props.className;
    expect(flat).toContain("bg-surface-inset");
    expect(flat).toContain("rounded");
    expect(flat).toContain("px-3.5");
    const plain = screen.getByTestId("plain").props.className;
    expect(plain).toContain("border-t");
    expect(plain).toContain("border-subtle");
    expect(plain).not.toContain("bg-surface-inset");
  });

  it("gives pressable rows the 44px target, the press tint and the focus ring", () => {
    const pressable = listItemStyles({ pressable: true });
    expect(pressable).toContain("min-h-touch");
    expect(pressable).toContain("web:focus-visible:shadow-halo");
    expect(listItemStyles({ tone: "plain", pressable: true })).toContain("active:bg-primary/8");
    expect(listItemStyles({ tone: "paper" })).toContain("bg-surface-elevated");
    expect(listItemStyles({ tone: "night" })).toContain("on-night");
    expect(listItemStyles()).toContain("flex");
  });

  it("forwards its ref to the row", async () => {
    const ref = createRef<ComponentRef<typeof View>>();
    await renderWithProviders(<ListItem ref={ref} title="Raj Niwas Palace" onPress={jest.fn()} />);
    expect(ref.current).not.toBeNull();
  });

  it("says the whole name once the phone's text is large, with the chip underneath", async () => {
    const sizes = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
    Dimensions.set({ ...sizes, window: { ...sizes.window, fontScale: 1.9 } });
    await renderWithProviders(
      <ListItem
        title="My enquiries"
        subtitle="Four hotels"
        trailing={<StatusChip label="1 to answer" tone="danger" />}
        testID="row"
      />,
    );
    expect(screen.getByText("My enquiries").props.numberOfLines).toBeUndefined();
    expect(screen.getByText("Four hotels").props.numberOfLines).toBeUndefined();
    // The words and the chip share the row's one block, so neither squeezes the other.
    expect(screen.getByTestId("row").children).toHaveLength(1);
    expect(within(screen.getByTestId("row")).getByText("1 to answer")).toBeOnTheScreen();
    await act(() => Dimensions.set(sizes));
  });
});
