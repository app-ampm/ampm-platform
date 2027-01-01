import { createRef, type ComponentRef } from "react";
import { AccessibilityInfo, Dimensions, type Pressable } from "react-native";

import { act, classes, fireEvent, renderWithProviders, screen, waitFor } from "../../test/render";
import { Button } from "./button";
import { buttonLabelStyles, buttonStyles, type ButtonVariant } from "./button.styles";

const FILL: Record<ButtonVariant, readonly string[]> = {
  primary: ["bg-brand", "active:bg-brand/85", "web:hover:bg-brand-hover"],
  secondary: ["border-strong", "bg-transparent", "web:hover:bg-primary/8"],
  here: ["bg-highlight", "active:bg-highlight/85"],
  ink: ["on-night", "bg-surface", "web:hover:bg-surface-elevated"],
  night: ["on-night", "bg-surface-elevated", "web:hover:bg-surface-inset"],
  gold: ["on-night", "bg-brand", "web:hover:bg-brand-hover"],
  ivory: ["on-ivory", "bg-surface"],
  ghost: ["bg-transparent", "border-transparent", "web:hover:bg-primary/8"],
  link: ["bg-transparent", "border-transparent", "px-0"],
  destructive: ["border-alert", "bg-transparent", "web:hover:bg-alert/8"],
};

const INK: Record<ButtonVariant, string> = {
  primary: "text-brand-ink",
  secondary: "text-primary",
  here: "text-highlight-ink",
  ink: "text-primary",
  night: "text-primary",
  gold: "text-brand-ink",
  ivory: "text-primary",
  ghost: "text-primary",
  link: "text-primary",
  destructive: "text-alert",
};

const variantNames: readonly ButtonVariant[] = [
  "primary",
  "secondary",
  "here",
  "ink",
  "night",
  "gold",
  "ivory",
  "ghost",
  "link",
  "destructive",
];

describe("Button", () => {
  afterEach(() => jest.restoreAllMocks());

  it("calls onPress and is named by its label", async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button onPress={onPress}>Save</Button>);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("blocks presses, exposes the state and goes quiet when disabled", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <Button onPress={onPress} disabled>
        Unavailable
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Unavailable" });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.className).toContain("bg-surface-inset");
    expect(screen.getByText("Unavailable").props.className).toContain("text-muted");
  });

  it("shows a spinner, keeps the label and announces busy while loading", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <Button onPress={onPress} loading>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(screen.getByTestId("button-spinner")).toBeOnTheScreen();
    expect(screen.getByText("Save")).toBeOnTheScreen();
    // Loading is not the disabled look: the fill stays.
    expect(button.props.className).toContain("bg-brand");
    expect(button.props.className).not.toContain("border-dashed");
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("holds the spinner still when the person reduces motion", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderWithProviders(<Button loading>Save</Button>);
    // The still indicator is decorative (the button itself announces busy), hence hidden elements.
    const still = () => screen.getByTestId("button-spinner-still", { includeHiddenElements: true });
    await waitFor(() => expect(still()).toBeOnTheScreen());
    expect(screen.queryByTestId("button-spinner")).toBeNull();
  });

  it("draws an icon-only button as a circle named by its label", async () => {
    await renderWithProviders(
      <Button
        variant="night"
        icon="heart"
        accessibilityLabel="Save hotel"
        onPress={() => undefined}
      />,
    );
    const button = screen.getByRole("button", { name: "Save hotel" });
    for (const name of ["h-12", "w-12", "px-0", "rounded-full"])
      expect(button.props.className).toContain(name);
    expect(buttonStyles({ size: "sm", iconOnly: true })).toContain("h-touch w-touch");
    expect(buttonStyles({ size: "lg", iconOnly: true })).toContain("h-14 w-14");
  });

  it("is 44, 48 or 56 tall", () => {
    expect(buttonStyles({ size: "sm" })).toContain("min-h-touch px-4.5");
    expect(buttonStyles({ size: "md" })).toContain("min-h-12 px-5.5");
    expect(buttonStyles({ size: "lg" })).toContain("min-h-14 px-7");
  });

  it("maps every variant to its fill, nearly square, with a focus ring", () => {
    for (const variant of variantNames) {
      const classes = buttonStyles({ variant });
      expect(classes).toContain("rounded-xs");
      expect(classes).toContain("web:focus-visible:shadow-halo");
      for (const name of FILL[variant]) expect(classes).toContain(name);
    }
  });

  it("drops the fills and the hover tints for every disabled variant", () => {
    for (const variant of variantNames) {
      const classes = buttonStyles({ variant, disabled: true }).split(" ");
      // A text link has no fill to go quiet: only its words do.
      const fill = variant === "link" ? "bg-transparent" : "bg-surface-inset";
      expect(classes).toEqual(expect.arrayContaining(["border-transparent", fill]));
      expect(classes.filter((name) => name.includes("hover:bg-"))).toEqual([]);
      expect(classes).not.toContain("bg-brand");
    }
  });

  it("sets the label in small capitals in the variant's ink at 12 or 13, words alone in sentence case", async () => {
    for (const variant of variantNames) {
      const label = buttonLabelStyles({ variant });
      expect(label).toContain(INK[variant]);
      const isSentence = variant === "ghost" || variant === "link";
      expect(label.includes("uppercase")).toBe(!isSentence);
      expect(label).toContain(isSentence ? "font-sans-semibold" : "font-sans-bold");
    }
    expect(buttonLabelStyles({ size: "sm" })).toContain("text-2xs");
    expect(buttonLabelStyles({ size: "md" })).toContain("text-xs");
    expect(buttonLabelStyles({ size: "lg" })).toContain("text-xs");
    expect(buttonLabelStyles({ disabled: true })).toContain("text-muted");

    await renderWithProviders(<Button>Approve version 3</Button>);
    const label = screen.getByText("Approve version 3");
    expect(label.props.className).toContain("text-brand-ink");
    expect(label.props.className).toContain("font-sans-bold");
    expect(label.props.accessibilityRole).toBeUndefined();
  });

  it("forwards its ref to the pressable", async () => {
    const ref = createRef<ComponentRef<typeof Pressable>>();
    await renderWithProviders(<Button ref={ref}>Save</Button>);
    expect(ref.current).not.toBeNull();
  });

  // A switched-off button is a quiet fill of the card it stands on, so its words take that card's ink.
  it.each(["ink", "night", "ivory"] as const)(
    "drops the %s button's own colours when it is disabled",
    (variant) => {
      expect(classes(buttonStyles({ variant })).some((name) => name.startsWith("on-"))).toBe(true);
      const off = classes(buttonStyles({ variant, disabled: true }));
      expect(off.some((name) => name.startsWith("on-"))).toBe(false);
      expect(off).toContain("bg-surface-inset");
    },
  );

  // "ASK FOR CHA…" in a side card on a tablet says nothing, and a button wider than its card runs off it.
  it("keeps inside its place, where a long label takes a second line", async () => {
    await renderWithProviders(
      <Button testID="whatsapp">I agree, send me WhatsApp messages</Button>,
    );
    expect(screen.getByTestId("whatsapp").props.className).toContain("max-w-full");
    const label = screen.getByText("I agree, send me WhatsApp messages");
    expect(label.props.numberOfLines).toBe(2);
  });

  it("gives its label the lines it needs once the phone's text is large", async () => {
    const sizes = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
    const { rerender } = await renderWithProviders(<Button>Ask about my dates</Button>);
    expect(screen.getByText("Ask about my dates").props.numberOfLines).toBe(2);
    await act(() => Dimensions.set({ ...sizes, window: { ...sizes.window, fontScale: 1.9 } }));
    await rerender(<Button>Ask about my dates</Button>);
    expect(screen.getByText("Ask about my dates").props.numberOfLines).toBeUndefined();
    await act(() => Dimensions.set(sizes));
  });
});
