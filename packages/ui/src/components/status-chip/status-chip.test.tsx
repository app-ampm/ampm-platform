import { classes, renderWithProviders, screen } from "../../test/render";
import { StatusChip } from "./status-chip";
import {
  chipIconInk,
  chipInk,
  chipStyles,
  chipTextStyles,
  type StatusTone,
} from "./status-chip.styles";

/** The six treatments of docs/design/dusk.md §5: the fill or the line, then the ink of the label. */
const TREATMENTS: readonly (readonly [StatusTone, readonly string[], string])[] = [
  ["success", ["border-strong", "bg-surface-elevated"], "text-primary"],
  ["info", ["border-subtle", "bg-surface-elevated"], "text-muted"],
  ["warning", ["bg-waiting"], "text-waiting-ink"],
  ["danger", ["bg-brand"], "text-brand-ink"],
  ["neutral", ["bg-quiet"], "text-quiet-ink"],
  ["brand", ["border-subtle", "bg-surface-elevated"], "text-muted"],
];

describe("StatusChip", () => {
  it("always carries its label, read as one text element", async () => {
    await renderWithProviders(<StatusChip label="Verified" tone="success" icon="check" />);
    const chip = screen.getByLabelText("Verified");
    expect(chip).toHaveProp("accessible", true);
    expect(chip).toHaveProp("accessibilityRole", "text");
    expect(screen.getByText("Verified")).toBeOnTheScreen();
  });

  it("lets the spoken label differ from the visible one", async () => {
    await renderWithProviders(
      <StatusChip label="2 blocked" tone="danger" accessibilityLabel="2 tasks blocked" />,
    );
    expect(screen.getByLabelText("2 tasks blocked")).toBeOnTheScreen();
  });

  it.each(TREATMENTS)("draws %s with its fill and ink", async (tone, fill, ink) => {
    await renderWithProviders(<StatusChip label="Status" tone={tone} testID="chip" />);
    const pill = classes(screen.getByTestId("chip").props.className);
    for (const token of fill) {
      expect(classes(chipStyles({ tone }))).toContain(token);
      expect(pill).toContain(token);
    }
    expect(classes(chipTextStyles({ tone }))).toContain(ink);
    expect(classes(screen.getByText("Status").props.className)).toContain(ink);
  });

  it("is a small square label whose recipe also works as plain DOM classes", () => {
    const chip = classes(chipStyles({}));
    expect(chip).toContain("rounded-xs");
    // The website's DOM elements are display:block until a recipe says flex.
    expect(chip).toContain("flex");
    expect(classes(chipTextStyles({}))).toEqual(
      expect.arrayContaining(["font-sans-semibold", "text-xs"]),
    );
  });

  it("tightens the padding at the small size", () => {
    expect(classes(chipStyles({ size: "sm" }))).toEqual(
      expect.arrayContaining(["px-2.5", "min-h-6"]),
    );
    expect(classes(chipStyles({ size: "md" }))).toEqual(
      expect.arrayContaining(["px-2.5", "min-h-7"]),
    );
  });

  // Colour is never the only cue: a status has an icon beside its word.
  it("draws the tone's icon, a gold tick for what is done, another when named, or none", async () => {
    const tree = () => JSON.stringify(screen.toJSON());
    await renderWithProviders(<StatusChip label="Holds 420" tone="success" testID="chip" />);
    expect(tree()).toContain("RNSVGSvgView");
    expect(tree()).toContain(chipIconInk.success);
    expect(chipIconInk.danger).toBe(chipInk.danger);
    await renderWithProviders(<StatusChip label="26 h late" tone="danger" icon="alert-circle" />);
    expect(tree()).toContain("RNSVGSvgView");
    await renderWithProviders(<StatusChip label="Asked hotel" tone="warning" icon={null} />);
    expect(tree()).not.toContain("RNSVGSvgView");
    await renderWithProviders(<StatusChip label="Submitted" tone="info" />);
    expect(tree()).not.toContain("RNSVGSvgView");
  });

  it("cuts a label that doesn't fit, unless its end matters", async () => {
    await renderWithProviders(<StatusChip label="Asked hotel" tone="warning" testID="chip" />);
    expect(screen.getByText("Asked hotel")).toHaveProp("numberOfLines", 1);
    const due = "Needs your answer by 5 Jan";
    await renderWithProviders(<StatusChip label={due} tone="danger" wraps testID="due" />);
    expect(screen.getByText(due)).not.toHaveProp("numberOfLines", 1);
    // It keeps to the width it is given, so that there is a line to run on to.
    expect(classes(screen.getByTestId("due").props.className)).toContain("max-w-full");
  });

  it("passes className and view props to the pill", async () => {
    await renderWithProviders(
      <StatusChip label="Demo" tone="brand" className="self-stretch" testID="chip" nativeID="x" />,
    );
    const chip = screen.getByTestId("chip");
    expect(classes(chip.props.className)).toContain("self-stretch");
    expect(classes(chip.props.className)).not.toContain("self-start");
    expect(chip).toHaveProp("nativeID", "x");
  });
});
