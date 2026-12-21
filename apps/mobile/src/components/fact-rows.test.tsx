import { Text } from "@ampm/ui";

import { renderWithProviders, screen, within } from "../test/render";
import { FactRows } from "./fact-rows";

describe("FactRows", () => {
  it("reads each fact as one element: its label, what it is and the quieter line", async () => {
    await renderWithProviders(
      <FactRows
        items={[
          { key: "email", label: "Email", value: "priya@example.com" },
          { key: "bride", label: "Bride", value: "Priya", detail: "Father, Rahul Sharma" },
        ]}
      />,
    );
    expect(screen.getByLabelText("Email: priya@example.com")).toBeOnTheScreen();
    expect(screen.getByLabelText("Bride: Priya, Father, Rahul Sharma")).toBeOnTheScreen();
  });

  it("shows a dash for what is not known, and says so to a screen reader", async () => {
    await renderWithProviders(<FactRows items={[{ key: "email", label: "Email", value: null }]} />);
    expect(screen.getByText("—")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email: not given")).toBeOnTheScreen();
  });

  it("puts something to press or see at the end of its row", async () => {
    await renderWithProviders(
      <FactRows
        items={[{ key: "paid", label: "Paid", value: "Online", trailing: <Text>Open</Text> }]}
      />,
    );
    expect(within(screen.getByTestId("fact-paid")).getByText("Open")).toBeOnTheScreen();
  });

  it("stands the label over the fact in a narrow panel, and still reads as one", async () => {
    await renderWithProviders(
      <FactRows isStacked items={[{ key: "plan", label: "Plan", value: "Hotel Discovery" }]} />,
    );
    const row = screen.getByLabelText("Plan: Hotel Discovery");
    expect(String(row.props.className).split(" ")).not.toContain("flex-row");
  });
});
