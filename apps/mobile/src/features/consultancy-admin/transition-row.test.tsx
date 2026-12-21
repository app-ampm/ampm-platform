import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { TransitionRow } from "./transition-row";

describe("TransitionRow", () => {
  it("renders nothing when there is nowhere left to go", async () => {
    await renderWithProviders(<TransitionRow nexts={[]} pending={false} onMove={jest.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names each move by the status it goes to, in sentence case", async () => {
    await renderWithProviders(
      <TransitionRow nexts={["no_availability", "cancelled"]} pending={false} onMove={jest.fn()} />,
    );
    expect(screen.getByRole("button", { name: "No availability" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cancelled" })).toBeOnTheScreen();
  });

  it("offers each move in the caller's words and reports the one pressed", async () => {
    const onMove = jest.fn();
    const label = (status: string) => (status === "sent" ? "Send to client" : "Cancel agreement");
    await renderWithProviders(
      <TransitionRow nexts={["sent", "cancelled"]} pending={false} onMove={onMove} label={label} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Cancel agreement" }));
    expect(onMove).toHaveBeenCalledWith("cancelled");
    expect(screen.getByRole("button", { name: "Send to client" })).toBeOnTheScreen();
  });

  it("marks only a real step forward: a lone cancel never looks like the way on", async () => {
    const className = (name: string) =>
      String(screen.getByRole("button", { name }).props.className);
    const row = (hasForward: boolean) => (
      <TransitionRow
        nexts={["cancelled"]}
        pending={false}
        onMove={jest.fn()}
        hasForward={hasForward}
      />
    );
    const { rerender } = await renderWithProviders(row(true));
    expect(className("Cancelled")).toContain("bg-highlight");
    await rerender(row(false));
    expect(className("Cancelled")).not.toContain("bg-highlight");
  });

  it("keeps every button busy while a move is on its way", async () => {
    const onMove = jest.fn();
    await renderWithProviders(
      <TransitionRow nexts={["confirmed", "cancelled"]} pending onMove={onMove} />,
    );
    for (const name of ["Confirmed", "Cancelled"]) {
      expect(screen.getByRole("button", { name })).toBeBusy();
      await fireEvent.press(screen.getByRole("button", { name }));
    }
    expect(onMove).not.toHaveBeenCalled();
  });
});
