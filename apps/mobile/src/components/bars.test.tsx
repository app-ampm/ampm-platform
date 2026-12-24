import { render, screen, within } from "../test/render";
import { Bars } from "./bars";

describe("Bars (Admin-Reports)", () => {
  it("say each number after its bar, and read it with what it counts", async () => {
    await render(
      <Bars
        testID="sources"
        bars={[
          { key: "website", label: "Website", value: "4", fraction: 1 },
          { key: "referral", label: "Referral", value: "1", fraction: 0.25 },
        ]}
      />,
    );
    expect(screen.getByLabelText("Website: 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Referral: 1")).toBeOnTheScreen();
    expect(within(screen.getByTestId("sources")).getAllByRole("listitem")).toHaveLength(2);
  });

  it("read a shortened amount in full", async () => {
    await render(
      <Bars
        hasLongValues
        bars={[{ key: "paid", label: "Paid", value: "₹42 L", spoken: "₹42,00,000", fraction: 0.6 }]}
      />,
    );
    expect(screen.getByText("₹42 L")).toBeOnTheScreen();
    expect(screen.getByLabelText("Paid: ₹42,00,000")).toBeOnTheScreen();
  });
});
