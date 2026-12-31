import { Linking } from "react-native";

import type { MeResponse, WeddingContract } from "@ampm/core";
import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { everyAnswer, failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { HALL } from "../wedding-budget/wedding-budget.test-utils";
import {
  ENQUIRY_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { ContractScreen } from "./contract-screen";
import {
  contractAt,
  contractsApi,
  PLANNING,
  SIGNED,
  WITH_FLORIST,
  WITH_PALACE,
} from "./wedding-contracts.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: WeddingContract) => (
  <ContractScreen projectId={WEDDING_ID} contractId={id} />
);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));
/** Confirms the sheet that asks before a move. */
const confirm = async (name: string) =>
  fireEvent.press((await inside("contract-move")).getByRole("button", { name }));

/** Which of the page's buttons there are, in order. */
const buttons = () => {
  const all = [
    "move-signed",
    "move-sent",
    "move-active",
    "move-completed",
    "edit",
    "move-terminated",
  ];
  return all.filter((each) => screen.queryByTestId(`contract-${each}`) !== null);
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("one contract (D-324)", () => {
  it.each([1440, 390])("shows its terms, paper, lines and notes, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(pageOf(WITH_PALACE), contractsApi(weddingsMe(["SA"])).fetch);
    expect(await screen.findByRole("header", { name: WITH_PALACE.title })).toBeOnTheScreen();
    expect(
      screen.getByText("Ananya & Kabir. With Raj Niwas Palace. 12 to 14 February 2027"),
    ).toBeOnTheScreen();
    expect((await inside("contract-file")).getByText("Version 1")).toBeOnTheScreen();
    expect((await inside("contract-covers")).getByText(HALL.title)).toBeOnTheScreen();
    const internal = await inside("contract-internal");
    expect(internal.getByText("What we pay. The family never sees this")).toBeOnTheScreen();
    expect(internal.getByLabelText("We pay: ₹8,20,000")).toBeOnTheScreen();
    // What AMPM pays is in that box, and nowhere else.
    expect(screen.getAllByText("₹8,20,000")).toHaveLength(1);
    expect(internal.getByText("The price holds until December.")).toBeOnTheScreen();
  });

  it("leads to a line it pays for, and to the hotel's enquiry", async () => {
    await renderWithApi(pageOf(WITH_PALACE), contractsApi(weddingsMe(["SA"])).fetch);
    await press(`contract-covers-${HALL.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, lineId: HALL.id } }),
    );
    await press("contract-enquiry");
    expect(mockPush).toHaveBeenLastCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });

  it("reads the same for one that is not there and one that is not theirs", async () => {
    const vendors = contractsApi(weddingsMe(["VC"]), { suppliers: [WITH_FLORIST] });
    await renderWithApi(pageOf(WITH_PALACE), vendors.fetch);
    expect(await screen.findByText("This contract isn’t here")).toBeOnTheScreen();
  });

  it("covers no line of the budget when it is the client's", async () => {
    await renderWithApi(pageOf(PLANNING), contractsApi(weddingsMe(["FA"])).fetch);
    expect(await screen.findByText("₹24,00,000")).toBeOnTheScreen();
    expect(screen.queryByTestId("contract-covers")).toBeNull();
  });
});

describe("what may be done about it (permission-matrix §5.7 and §7)", () => {
  const FINISHED = { ...SIGNED, status: "completed" } as const;
  it.each<[string, MeResponse, WeddingContract, readonly string[]]>([
    [
      "the hotel team, ready to sign",
      weddingsMe(["HT"]),
      WITH_PALACE,
      ["move-signed", "edit", "move-terminated"],
    ],
    [
      "the vendor team, not agreed yet",
      weddingsMe(["VC"]),
      WITH_FLORIST,
      ["move-sent", "edit", "move-terminated"],
    ],
    [
      "Finance, a signed one",
      weddingsMe(["FA"]),
      SIGNED,
      ["move-active", "move-completed", "edit", "move-terminated"],
    ],
    ["Finance, a finished one", weddingsMe(["FA"]), FINISHED, []],
    ["the Project Manager, a hotel's", priyasMe(), WITH_PALACE, []],
    [
      "the Project Manager, the client's",
      priyasMe(),
      PLANNING,
      ["move-sent", "edit", "move-terminated"],
    ],
    ["Sales, the client's", weddingsMe(["SM"]), PLANNING, []],
  ])("%s", async (_, me, contract, may) => {
    const answers =
      contract.party === "client" ? { client: [contract] } : { suppliers: [contract] };
    const client = await renderWithApi(pageOf(contract), contractsApi(me, answers).fetch);
    // Who is reading decides them: nothing may still be on its way, and then the page is drawn from it.
    await screen.findByTestId("contract-status");
    await everyAnswer(client);
    await waitFor(() => expect(buttons()).toEqual(may));
    expect(screen.queryByTestId("contract-file-attach") !== null).toBe(may.length > 0);
  });
});

describe("moving it on", () => {
  it("signs it for the day chosen, today unless told otherwise", async () => {
    const api = contractsApi(weddingsMe(["HT"]));
    await renderWithApi(pageOf(WITH_PALACE), api.fetch);
    await press("contract-move-signed");
    const sheet = await inside("contract-move");
    expect(sheet.getByText(/“Contract signed” step of the hotel’s enquiry/)).toBeOnTheScreen();
    await confirm("Mark as signed");
    expect(await screen.findByText("The contract is signed")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${contractAt(WITH_PALACE)}/moves`,
        body: { to: "signed", signedAt: "2026-11-06" },
      }),
    ]);
  });

  it("asks why it ends", async () => {
    const api = contractsApi(weddingsMe(["SA"]), { suppliers: [SIGNED] });
    await renderWithApi(pageOf(SIGNED), api.fetch);
    await press("contract-move-terminated");
    await confirm("End it");
    expect(await screen.findByText("Say why it ends")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("contract-end-reason", " They closed the hall ");
    await confirm("End it");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({ to: "terminated", reason: "They closed the hall" });
  });

  it("says what the server said when it could not", async () => {
    const refused = "The family has not approved every line yet";
    const routes = {
      [`${contractAt(WITH_PALACE)}/moves`]: () => failure("conflict", 409, refused),
    };
    await renderWithApi(pageOf(WITH_PALACE), contractsApi(weddingsMe(["HT"]), { routes }).fetch);
    await press("contract-move-signed");
    await confirm("Mark as signed");
    expect(await screen.findByText(refused)).toBeOnTheScreen();
  });
});

describe("changing it", () => {
  it("sends only what changed", async () => {
    const api = contractsApi(weddingsMe(["HT"]));
    await renderWithApi(pageOf(WITH_PALACE), api.fetch);
    await press("contract-edit");
    await type("contract-amount", "800000");
    await press("contract-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: contractAt(WITH_PALACE),
      body: { cost: { minor: 80_000_000, currency: "INR" } },
    });
  });

  it("holds the terms of a signed one, and still takes a note", async () => {
    const api = contractsApi(weddingsMe(["HT"]), { suppliers: [SIGNED] });
    await renderWithApi(pageOf(SIGNED), api.fetch);
    await press("contract-edit");
    expect(await screen.findByText("It’s signed, so its terms are settled")).toBeOnTheScreen();
    for (const term of ["contract-title", "contract-amount"]) {
      expect(screen.getByTestId(term)).toBeDisabled();
    }
    await type("contract-notes", "Half is paid.");
    await press("contract-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({ internalNotes: "Half is paid." });
  });
});

describe("its paper", () => {
  const pdf = (sizeBytes: number) => ({
    file: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
    mimeType: "application/pdf",
    sizeBytes,
    name: "contract.pdf",
  });

  it("is attached from a browser, and too big a one never leaves it", async () => {
    const api = contractsApi(weddingsMe(["VC"]));
    await renderWithApi(pageOf(WITH_FLORIST), api.fetch);
    jest.mocked(pickFile).mockResolvedValueOnce(pdf(21 * 1024 * 1024));
    await press("contract-file-attach");
    expect(await screen.findByText("This file is over the 20 MB limit")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    jest.mocked(pickFile).mockResolvedValueOnce(pdf(2_048));
    await press("contract-file-attach");
    expect(await screen.findByText("The contract is attached")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({ method: "POST", path: `${contractAt(WITH_FLORIST)}/file` }),
    ]);
  });

  it("opens through a link of its own", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderWithApi(pageOf(WITH_PALACE), contractsApi(priyasMe()).fetch);
    await press("contract-file-open");
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/paper"));
    open.mockRestore();
  });
});
