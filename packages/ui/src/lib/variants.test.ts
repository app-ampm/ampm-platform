import { variants } from "./variants";

const chip = variants("rounded-full px-3 py-1 text-sm", {
  variants: {
    tone: {
      settled: "bg-highlight-deep text-highlight-deep-ink",
      waiting: "bg-waiting text-waiting-ink",
    },
    size: { sm: "px-2 text-xs", md: "px-3" },
  },
  defaultVariants: { tone: "settled", size: "md" },
});

/** Class order is Tailwind's concern, not the caller's: compare the sets. */
const classes = (value: string) => value.split(" ").sort();

describe("variants", () => {
  it("applies the defaults", () => {
    expect(classes(chip())).toEqual(
      classes("rounded-full px-3 py-1 text-sm bg-highlight-deep text-highlight-deep-ink"),
    );
  });

  it("merges a variant's classes over the base instead of stacking them", () => {
    const result = chip({ size: "sm" });
    expect(classes(result)).toEqual(
      classes("rounded-full px-2 py-1 text-xs bg-highlight-deep text-highlight-deep-ink"),
    );
    expect(result).not.toContain("px-3");
    expect(result).not.toContain("text-sm");
  });

  it("merges a caller's className last", () => {
    const result = chip({ tone: "waiting", className: "py-2" });
    expect(classes(result)).toEqual(
      classes("rounded-full px-3 py-2 text-sm bg-waiting text-waiting-ink"),
    );
    expect(result).not.toContain("py-1");
  });
});
