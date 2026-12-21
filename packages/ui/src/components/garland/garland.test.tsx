import { renderWithProviders, screen } from "../../test/render";
import { Garland } from "./garland";

describe("Garland", () => {
  it("says how many of the steps are done", async () => {
    await renderWithProviders(<Garland steps={7} done={3} />);
    expect(screen.getByRole("image", { name: "3 of 7 done" })).toBeOnTheScreen();
  });

  it("says what is counted when it has a name", async () => {
    await renderWithProviders(<Garland steps={5} done={5} label="Your enquiry" />);
    expect(screen.getByLabelText("Your enquiry, 5 of 5 done")).toBeOnTheScreen();
  });

  it("becomes a bar above ten steps, with the same words", async () => {
    await renderWithProviders(<Garland steps={14} done={9} />);
    expect(screen.getByRole("progressbar", { name: "9 of 14 done" })).toBeOnTheScreen();
  });

  it("follows a step that is finished while it is on the screen", async () => {
    const { rerender } = await renderWithProviders(<Garland steps={4} done={1} />);
    await rerender(<Garland steps={4} done={2} />);
    expect(screen.getByLabelText("2 of 4 done")).toBeOnTheScreen();
  });
});
