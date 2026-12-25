import { Platform, StyleSheet, type ViewStyle } from "react-native";

import { spyOnAnnounce } from "../../test/announce";
import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Input } from "./input";
import { requiredLabel } from "./input.parts";
import { fieldStyles, fieldTextStyles } from "./input.styles";

/** The frame around the field's text input: its parent view. */
function frameOf(label: string): readonly string[] {
  return classes(screen.getByLabelText(label).parent?.props.className);
}

describe("Input", () => {
  it("is labelled and reports changes", async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(<Input label="Guest name" onChangeText={onChangeText} />);
    const field = screen.getByLabelText("Guest name");
    await fireEvent.changeText(field, "Priya");
    expect(onChangeText).toHaveBeenCalledWith("Priya");
  });

  // A phone keyboard's corrections and suggestion spaces inside an address made the API refuse it.
  it("types an email without autocorrect, spell check or capitals, unless the screen asks", async () => {
    await renderWithProviders(
      <>
        <Input label="Work email" keyboardType="email-address" testID="email" />
        <Input label="Guest name" testID="name" />
        <Input label="Contact email" keyboardType="email-address" autoCorrect testID="chosen" />
      </>,
    );
    const email = screen.getByTestId("email");
    expect(email).toHaveProp("autoCorrect", false);
    expect(email).toHaveProp("spellCheck", false);
    expect(email).toHaveProp("autoCapitalize", "none");
    expect(screen.getByTestId("name")).not.toHaveProp("autoCorrect");
    expect(screen.getByTestId("chosen")).toHaveProp("autoCorrect", true);
  });

  // The asterisk is drawn; the words say it. Read as "star" it would mean nothing.
  it("says a required field is required, never 'star'", async () => {
    await renderWithProviders(<Input label="Work email" required testID="email" />);
    const field = screen.getByTestId("email");
    expect(field).toHaveProp("accessibilityLabel", "Work email, required");
    expect(field).toHaveProp("aria-required", true);
    // The label element says it too, where a screen reader stops on it; its asterisk is drawn only.
    expect(screen.getByText("Work email", { exact: false })).toHaveProp(
      "accessibilityLabel",
      "Work email, required",
    );
    expect(screen.getByText("*", { exact: false, includeHiddenElements: true })).toHaveProp(
      "aria-hidden",
      true,
    );
  });

  it("words a required name for a screen reader, which controls outside the kit reuse", () => {
    expect(requiredLabel("Setting", true)).toBe("Setting, required");
    expect(requiredLabel("Unit type", false)).toBe("Unit type");
  });

  it("names an optional field by its label alone", async () => {
    await renderWithProviders(<Input label="Company" testID="company" />);
    expect(screen.getByTestId("company")).toHaveProp("accessibilityLabel", "Company");
    expect(screen.getByTestId("company")).toHaveProp("aria-required", false);
    expect(screen.queryByText("*", { exact: false, includeHiddenElements: true })).toBeNull();
  });

  it("shows help text, and the error instead of it", async () => {
    const { rerender } = await renderWithProviders(<Input label="Phone" helpText="10 digits" />);
    expect(screen.getByText("10 digits")).toBeOnTheScreen();
    await rerender(
      <Input label="Phone" helpText="10 digits" errorText="Enter a 10-digit number" />,
    );
    expect(screen.queryByText("10 digits")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a 10-digit number");
    expect(screen.getByLabelText("Phone")).toHaveProp("aria-invalid", true);
  });

  it("shows the error in the alert colour behind its icon, and keeps what was typed", async () => {
    await renderWithProviders(
      <Input label="Mobile number" value="98765" errorText="Enter the 10-digit mobile number" />,
    );
    expect(classes(screen.getByRole("alert").props.className)).toContain("text-alert");
    expect(frameOf("Mobile number")).toContain("border-alert");
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("98765");
  });

  it("keeps the help line quieter than the label", async () => {
    await renderWithProviders(<Input label="Guest name" helpText="As on the invitation" />);
    expect(classes(screen.getByText("As on the invitation").props.className)).toContain(
      "text-muted",
    );
    expect(classes(screen.getByText("Guest name").props.className)).toContain("text-primary");
  });

  it("announces the error, and not the help text, on iOS", async () => {
    const announce = spyOnAnnounce();
    const { rerender } = await renderWithProviders(<Input label="Phone" helpText="10 digits" />);
    expect(announce).not.toHaveBeenCalled();
    await rerender(
      <Input label="Phone" helpText="10 digits" errorText="Enter a 10-digit number" />,
    );
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith("Enter a 10-digit number", { queue: true });
    jest.restoreAllMocks();
  });

  // Announcing (ui.md) a field hidden from VoiceOver makes it speak what the user cannot reach,
  // the rule Callout, StateView and OfflineState already follow (isHiddenFromVoiceOver).
  it.each([
    { className: "hidden" },
    { className: "native:hidden" },
    { className: "hidden web:flex" },
  ])("keeps the error silent on iOS while the field is hidden (%o)", async (hiding) => {
    const announce = spyOnAnnounce();
    await renderWithProviders(<Input label="Phone" errorText="Enter a number" {...hiding} />);
    expect(announce).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  // These props reach the text input only: the label and the alert message stay in the
  // accessibility tree, so VoiceOver can still reach the error and ui.md:13 wants it announced.
  it.each([{ accessibilityElementsHidden: true }, { "aria-hidden": true }])(
    "still announces the error on iOS when only the text input is hidden (%o)",
    async (hiding) => {
      const announce = spyOnAnnounce();
      await renderWithProviders(<Input label="Phone" errorText="Enter a number" {...hiding} />);
      expect(screen.getByRole("alert")).toHaveTextContent("Enter a number");
      expect(announce).toHaveBeenCalledWith("Enter a number", { queue: true });
      jest.restoreAllMocks();
    },
  );

  it("cannot be edited when disabled, and dims its text", async () => {
    await renderWithProviders(<Input label="Reference" disabled defaultValue="AMPM-1" />);
    const field = screen.getByLabelText("Reference");
    expect(field).toBeDisabled();
    expect(classes(field.props.className)).toContain("text-muted");
    expect(frameOf("Reference")).toEqual(expect.arrayContaining(["border-dashed"]));
  });

  it("shows a prefix before the value with a divider, and stays labelled by its label", async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(
      <Input label="Mobile number" prefix="+91" onChangeText={onChangeText} />,
    );
    const prefix = screen.getByText("+91");
    expect(classes(prefix.props.className)).toContain("text-field-muted");
    const divider = prefix.parent?.children.find(
      (child) => typeof child !== "string" && classes(child.props.className).includes("w-px"),
    );
    expect(divider).toBeDefined();
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "98765 43210");
    expect(onChangeText).toHaveBeenCalledWith("98765 43210");
  });

  it("draws the focus line while focused, and the field edge after", async () => {
    await renderWithProviders(<Input label="Email" />);
    expect(frameOf("Email")).toContain("border-field-line");
    await fireEvent(screen.getByLabelText("Email"), "focus");
    expect(frameOf("Email")).toContain("border-focus");
    await fireEvent(screen.getByLabelText("Email"), "blur");
    expect(frameOf("Email")).toContain("border-field-line");
  });

  it("has a taller minimum when multiline", async () => {
    await renderWithProviders(<Input label="Anything else?" multiline />);
    expect(classes(screen.getByLabelText("Anything else?").props.className)).toContain("min-h-24");
  });

  describe("an example in a box of several lines, on an iPhone that takes one that has gone for it", () => {
    const LAYOUT = { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 96 } } };
    const box = () => screen.getByLabelText("Your answer");
    const roomBelow = () =>
      (StyleSheet.flatten(box().props.style) as ViewStyle | undefined)?.paddingBottom;
    const answer = (example?: string) => (
      <Input label="Your answer" multiline placeholder={example} style={{ opacity: 1 }} />
    );

    it("starts a hair taller inside, so the phone finds room for it, and gives that back", async () => {
      await renderWithProviders(answer("e.g. Yes, at the west gate"));
      expect(roomBelow()).toBe(12 + StyleSheet.hairlineWidth);
      await fireEvent(box(), "layout", LAYOUT);
      expect(roomBelow()).toBeUndefined();
      expect(box()).toHaveStyle({ opacity: 1 });
    });

    it("does so again for every other example, though the box stays as tall", async () => {
      const app = await renderWithProviders(answer("e.g. Yes, at the west gate"));
      await fireEvent(box(), "layout", LAYOUT);
      await app.rerender(answer("e.g. No, the lawn is taken"));
      expect(roomBelow()).toBe(12 + StyleSheet.hairlineWidth);
      await app.rerender(answer("e.g. We are asking the hotel"));
      expect(roomBelow()).toBeUndefined();
    });

    it("leaves a box without one, and other phones, as they are", async () => {
      const app = await renderWithProviders(answer());
      expect(roomBelow()).toBeUndefined();
      jest.replaceProperty(Platform, "OS", "android");
      await app.rerender(answer("e.g. Yes, at the west gate"));
      expect(roomBelow()).toBeUndefined();
      jest.restoreAllMocks();
    });
  });

  it("colours the placeholder and the cursor by class, for the field's own cream", async () => {
    await renderWithProviders(<Input label="Email" placeholder="e.g. you@example.com" />);
    expect(classes(screen.getByLabelText("Email").props.className)).toEqual(
      expect.arrayContaining(["placeholder:text-field-muted", "caret-field-ink"]),
    );
  });

  it("styles each state from the tokens", () => {
    expect(classes(fieldStyles())).toEqual(
      expect.arrayContaining(["rounded", "bg-field", "border-field-line", "px-4"]),
    );
    expect(classes(fieldStyles({ state: "error" }))).toContain("border-alert");
    expect(classes(fieldStyles({ state: "focused" }))).toEqual(
      expect.arrayContaining(["border-focus"]),
    );
    expect(classes(fieldStyles({ state: "disabled" }))).toEqual(
      expect.arrayContaining(["border-dashed", "border-field-edge"]),
    );
    expect(classes(fieldStyles({ size: "md" }))).toContain("min-h-12.5");
    expect(classes(fieldTextStyles())).toEqual(
      expect.arrayContaining(["py-3", "font-sans-semibold", "text-base", "text-field-ink"]),
    );
    // A browser gives a text box a least width of its own, which would push a button after it out of the field.
    expect(classes(fieldTextStyles())).toContain("min-w-0");
  });

  it("is a pill without an edge for a search, its label for screen readers only", async () => {
    await renderWithProviders(<Input label="Search hotels" leadingIcon="search" />);
    expect(frameOf("Search hotels")).toEqual(expect.arrayContaining(["rounded-full", "bg-track"]));
    expect(frameOf("Search hotels")).not.toContain("border-field-line");
    expect(classes(screen.getByText("Search hotels").props.className)).toEqual(
      expect.arrayContaining(["native:hidden", "web:sr-only"]),
    );
  });

  it("carries its label inside as a field of a search bar, spoken once", async () => {
    await renderWithProviders(<Input look="bar" label="Hotel’s name" placeholder="Any hotel" />);
    const field = screen.getByLabelText("Hotel’s name");
    expect(field).toHaveProp("placeholder", "Any hotel");
    // The words over the text are for the eye: the field already has them as its name.
    const words = screen.getAllByText("Hotel’s name", { includeHiddenElements: true });
    expect(words.filter((word) => word.props["aria-hidden"] === true)).toHaveLength(1);
    expect(classes(fieldStyles({ look: "bar" }))).toEqual(
      expect.arrayContaining(["min-h-16.5", "bg-transparent", "border-transparent"]),
    );
  });

  it("stands its label at the left as a line of a phone's card", async () => {
    await renderWithProviders(<Input look="row" label="Hotel’s name" />);
    expect(classes(screen.getByLabelText("Hotel’s name").props.className)).toContain("text-right");
    expect(classes(fieldStyles({ look: "row" }))).toEqual(
      expect.arrayContaining(["min-h-12", "border-transparent"]),
    );
  });

  it("still shows focus and errors in a search bar, where the edge is otherwise clear", () => {
    expect(classes(fieldStyles({ look: "bar", state: "focused" }))).toContain("border-focus");
    expect(classes(fieldStyles({ look: "bar", state: "error" }))).toContain("border-alert");
  });

  it("keeps a flex frame for the website's plain inputs", () => {
    expect(classes(fieldStyles())).toEqual(
      expect.arrayContaining(["flex", "flex-row", "web:focus-within:shadow-halo"]),
    );
  });
});
