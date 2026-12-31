import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ok, proposalFixture, renderWithApi } from "./commercial.fixtures";
import { detailFixture } from "./consultancy-admin.test-utils";
import { ProposalEditor } from "./proposal-editor";

// Leaving is tested with the real router (proposal-editor-leaving.test.tsx).
jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
  useRouter: () => ({}),
}));

const CREATE = "POST /consultancy-admin/proposals";

/** The page for a new proposal, on a phone (jest-expo's window). */
async function renderNew() {
  const onCreated = jest.fn();
  const sent = await renderWithApi(
    <ProposalEditor
      enquiry={detailFixture()}
      proposal={null}
      callName="Ananya"
      onCreated={onCreated}
      onLeave={jest.fn()}
      preview={{ href: "/enquiries/1/preview", onPress: jest.fn() }}
    />,
    { [CREATE]: () => ok(proposalFixture()) },
  );
  return { onCreated, sent };
}

const saveButton = () => screen.getByRole("button", { name: "Save the draft" });
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);

async function typeTotals(client: string, internal: string): Promise<void> {
  await type("proposal-client-total", client);
  await type("proposal-internal-total", internal);
}

/** Fills line 1 completely except its visibility, which the test chooses. */
async function fillFirstLine(): Promise<void> {
  await press("Add a line");
  await type("proposal-line-1-description", "Deluxe rooms");
  await fireEvent.press(screen.getByTestId("proposal-line-1-kind"));
  await fireEvent.press(screen.getByText("Room rate"));
  await type("proposal-line-1-quantity", "60");
  await type("proposal-line-1-unit", "12000");
  await type("proposal-line-1-total", "720000");
}

const isChecked = (key: string): boolean =>
  screen.getByTestId(`send-check-${key}`).props.accessibilityLabel.endsWith(": done");

describe("ProposalEditor: the totals", () => {
  it("types what it costs AMPM inside the internal panel, what the client pays outside it", async () => {
    await renderNew();
    const panel = screen.getByTestId("proposal-form-internal");
    expect(
      within(panel).getByText(`Cost and margin. ${uiCopy.internalPanel.label}`),
    ).toBeOnTheScreen();
    expect(within(panel).getByTestId("proposal-internal-total")).toBeOnTheScreen();
    expect(within(panel).queryByTestId("proposal-client-total")).toBeNull();
  });

  it("works out the margin as both are typed, in that panel only", async () => {
    await renderNew();
    expect(screen.getByText(/^Our margin shows here once both totals/)).toBeOnTheScreen();
    await typeTotals("18,00,000", "14,70,000");
    const panel = screen.getByTestId("proposal-form-internal");
    expect(within(panel).getByText("Our margin, 18.3%")).toBeOnTheScreen();
    expect(within(panel).getByText("₹3,30,000")).toBeOnTheScreen();
    expect(screen.getAllByText(/₹3,30,000/)).toHaveLength(1);
  });

  it("names the field in its error once it is left, and keeps what was typed", async () => {
    await renderNew();
    const field = screen.getByTestId("proposal-client-total");
    await fireEvent.changeText(field, "18 lakh");
    expect(screen.queryByRole("alert")).toBeNull();
    await fireEvent(field, "blur");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the client total in rupees, such as 25000",
    );
    expect(field).toHaveDisplayValue("18 lakh");
    expect(field).toHaveProp("aria-invalid", true);
  });
});

describe("ProposalEditor: the lines", () => {
  it("cannot be saved until a line's visibility is chosen, then adds up what the client sees", async () => {
    const { onCreated, sent } = await renderNew();
    await typeTotals("720000", "650000");
    await fillFirstLine();
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByTestId("proposal-lines-client-total")).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "Client sees it" }));
    const total = screen.getByTestId("proposal-lines-client-total");
    expect(within(total).getByText("₹7,20,000")).toBeOnTheScreen();
    await press("Save the draft");
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(sent.at(-1)?.body).toMatchObject({
      lines: [
        {
          itemType: "room_rate",
          description: "Deluxe rooms",
          quantity: 60,
          unitAmount: { minor: 1_200_000, currency: "INR" },
          totalAmount: { minor: 72_000_000, currency: "INR" },
          clientVisible: true,
        },
      ],
    });
  });

  it("moves a line kept to the team into an internal panel, out of the client's sum", async () => {
    const { sent, onCreated } = await renderNew();
    await typeTotals("720000", "650000");
    await fillFirstLine();
    await fireEvent.press(screen.getByRole("tab", { name: "Only the team" }));
    const line = () => screen.getByTestId("proposal-line-1");
    expect(within(line()).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-lines-client-total")).toBeNull();
    // Folded, it still reads as the team's.
    await press("Done with line 1");
    expect(within(line()).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    await press("Save the draft");
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(sent.at(-1)?.body).toMatchObject({ lines: [{ clientVisible: false }] });
  });

  it("folds a line once it is whole, and opens it again to change", async () => {
    await renderNew();
    await fillFirstLine();
    expect(screen.getByRole("button", { name: "Done with line 1" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("tab", { name: "Client sees it" }));
    await press("Done with line 1");
    expect(screen.queryByTestId("proposal-line-1-description")).toBeNull();
    const line = within(screen.getByTestId("proposal-line-1"));
    expect(line.getByText("60")).toBeOnTheScreen();
    expect(line.getByText("₹12,000")).toBeOnTheScreen();
    expect(line.getByText("₹7,20,000")).toBeOnTheScreen();
    expect(line.getByText("Ananya sees it")).toBeOnTheScreen();
    await press("Edit line 1");
    expect(screen.getByTestId("proposal-line-1-description")).toHaveDisplayValue("Deluxe rooms");
  });

  it("removes a line", async () => {
    await renderNew();
    await press("Add a line");
    await press("Remove line 1");
    expect(screen.queryByTestId("proposal-line-1")).toBeNull();
  });
});

describe("ProposalEditor: before it is sent", () => {
  it("ticks what is in place as it is written, and never holds the save back for it", async () => {
    await renderNew();
    expect(["prices", "sum", "validity", "document"].map(isChecked)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    await typeTotals("720000", "650000");
    expect(saveButton()).toBeEnabled();
    await fillFirstLine();
    await fireEvent.press(screen.getByRole("tab", { name: "Client sees it" }));
    await type("proposal-valid-until", "2099-01-31");
    expect(["prices", "sum", "validity", "document"].map(isChecked)).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});
