import { classes, renderWithProviders, screen } from "../../test/render";
import { Wordmark } from "./wordmark";

describe("Wordmark", () => {
  it("writes AMPM in ivory and verse slanted in gold, and is read as one name", async () => {
    await renderWithProviders(<Wordmark />);
    expect(screen.getByLabelText("AMPMverse")).toBeOnTheScreen();
    expect(classes(screen.getByLabelText("AMPMverse").props.className)).toEqual(
      expect.arrayContaining(["text-3xl", "text-primary"]),
    );
    expect(classes(screen.getByText("verse").props.className)).toEqual([
      "font-display-italic",
      "text-accent",
    ]);
  });

  it("is no heading, and takes another size", async () => {
    await renderWithProviders(<Wordmark className="text-4xl" />);
    expect(screen.queryByRole("header")).toBeNull();
    expect(classes(screen.getByLabelText("AMPMverse").props.className)).not.toContain("text-3xl");
  });
});
