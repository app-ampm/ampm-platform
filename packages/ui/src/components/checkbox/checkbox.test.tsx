import { createRef, useState, type ComponentRef } from "react";
import type { Pressable } from "react-native";

import { spyOnAnnounce } from "../../test/announce";
import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Checkbox, type CheckboxProps } from "./checkbox";
import { checkboxBoxStyles, checkboxRowStyles } from "./checkbox.styles";

type HarnessProps = Omit<CheckboxProps, "checked" | "onCheckedChange"> & {
  readonly initial?: boolean;
};

function Harness({ initial = false, ...props }: HarnessProps) {
  const [checked, setChecked] = useState(initial);
  return <Checkbox testID="demo" checked={checked} onCheckedChange={setChecked} {...props} />;
}

describe("Checkbox", () => {
  afterEach(() => jest.restoreAllMocks());

  it("is a labelled checkbox that ticks when the row is pressed", async () => {
    await renderWithProviders(<Harness label="I'd like a demo of hotel discovery" />);
    const box = screen.getByRole("checkbox", { name: "I'd like a demo of hotel discovery" });
    expect(box).not.toBeChecked();
    await fireEvent.press(screen.getByText("I'd like a demo of hotel discovery"));
    expect(box).toBeChecked();
  });

  it("calls onCheckedChange with the opposite value", async () => {
    const onCheckedChange = jest.fn();
    await renderWithProviders(
      <Checkbox label="Mehendi" checked onCheckedChange={onCheckedChange} />,
    );
    await fireEvent.press(screen.getByRole("checkbox"));
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("names a choice in bold with or without a line under it, and leaves a sentence to agree to light", async () => {
    await renderWithProviders(
      <>
        <Harness label="Fewer rooms" isChoice />
        <Harness label="A lower price" description="Tell us what you had in mind" />
        <Harness label="I've read the privacy notice" />
      </>,
    );
    const isBold = (label: string) =>
      classes(screen.getByText(label).props.className).includes("font-sans-semibold");
    expect(["Fewer rooms", "A lower price", "I've read the privacy notice"].map(isBold)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("is gold with a tick when ticked, a line when not", async () => {
    await renderWithProviders(<Harness label="Mehendi" />);
    expect(classes(screen.getByTestId("demo-box").props.className)).toContain("border-strong");
    expect(JSON.stringify(screen.toJSON())).not.toContain("text-brand-ink");
    await fireEvent.press(screen.getByRole("checkbox"));
    expect(classes(screen.getByTestId("demo-box").props.className)).toEqual(
      expect.arrayContaining(["bg-brand", "border-brand"]),
    );
    expect(JSON.stringify(screen.toJSON())).toContain("text-brand-ink");
  });

  it("keeps its spoken name with the label left out, on a target of 44 by 44", async () => {
    await renderWithProviders(<Harness label="Done: Print place cards" hideLabel />);
    const box = screen.getByRole("checkbox", { name: "Done: Print place cards" });
    expect(screen.queryByText("Done: Print place cards")).toBeNull();
    expect(classes(box.props.className)).toEqual(
      expect.arrayContaining(["min-h-touch", "min-w-touch"]),
    );
    await fireEvent.press(box);
    expect(box).toBeChecked();
  });

  it("strikes a step through once it is ticked", async () => {
    await renderWithProviders(<Harness label="Permit in hand" strikesWhenTicked />);
    const struck = () => classes(screen.getByText("Permit in hand").props.className);
    expect(struck()).not.toContain("line-through");
    await fireEvent.press(screen.getByRole("checkbox"));
    expect(struck()).toContain("line-through");
  });

  it("does nothing when disabled, and says so", async () => {
    const onCheckedChange = jest.fn();
    await renderWithProviders(
      <Checkbox
        testID="demo"
        label="Send me occasional news from AMPM"
        checked={false}
        onCheckedChange={onCheckedChange}
        disabled
      />,
    );
    const box = screen.getByRole("checkbox");
    expect(box).toBeDisabled();
    await fireEvent.press(box);
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(classes(screen.getByTestId("demo-box").props.className)).toContain("opacity-45");
    expect(
      classes(screen.getByText("Send me occasional news from AMPM").props.className),
    ).toContain("text-primary/70");
  });

  it("shows an error in the alert colour and announces it", async () => {
    const announce = spyOnAnnounce();
    await renderWithProviders(
      <Harness label="I've read the privacy notice" errorText="Tick the privacy notice to go on" />,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Tick the privacy notice to go on");
    expect(classes(alert.props.className)).toContain("text-alert");
    expect(classes(screen.getByTestId("demo-box").props.className)).toContain("border-alert");
    expect(screen.getByRole("checkbox")).toHaveProp("aria-invalid", true);
    expect(announce).toHaveBeenCalledWith("Tick the privacy notice to go on", { queue: true });
  });

  it("gives screen readers the description and the error after the label", async () => {
    await renderWithProviders(
      <Harness
        label="I've read the privacy notice"
        description="Asked once, on your first sign-in."
        errorText="Tick the privacy notice to go on"
      />,
    );
    expect(screen.getByRole("checkbox")).toHaveProp(
      "accessibilityHint",
      "Tick the privacy notice to go on. Asked once, on your first sign-in.",
    );
    expect(
      classes(screen.getByText("Asked once, on your first sign-in.").props.className),
    ).toContain("text-muted");
  });

  it("hands its ref to the pressable row", async () => {
    const ref = createRef<ComponentRef<typeof Pressable>>();
    await renderWithProviders(
      <Checkbox ref={ref} label="Mehendi" checked={false} onCheckedChange={jest.fn()} />,
    );
    expect(ref.current).not.toBeNull();
  });

  it("sets the label in the text colour", async () => {
    await renderWithProviders(<Harness label="Mehendi" />);
    expect(classes(screen.getByText("Mehendi").props.className)).toContain("text-body");
  });

  it("draws the box from the tokens, with a 44px row and the ring on keyboard focus", () => {
    expect(classes(checkboxBoxStyles({ checked: true }))).toEqual(
      expect.arrayContaining(["bg-brand", "h-5.5", "w-5.5", "rounded-xs"]),
    );
    expect(classes(checkboxBoxStyles({ checked: false }))).toContain("border-strong");
    expect(classes(checkboxBoxStyles({ checked: true, invalid: true }))).toContain("border-alert");
    expect(classes(checkboxBoxStyles({ checked: true, invalid: true }))).not.toContain(
      "border-brand",
    );
    expect(classes(checkboxBoxStyles())).toContain("web:group-focus-visible:shadow-halo");
    expect(classes(checkboxRowStyles())).toEqual(expect.arrayContaining(["min-h-touch", "group"]));
  });
});
