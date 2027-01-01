import { pickFile } from "@ampm/ui";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { ASK } from "../wedding-budget/wedding-budget.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
} from "../weddings/weddings.test-utils";
import {
  AGREED,
  ANANYA,
  answered,
  APPROVALS_PATH,
  PALACE,
  RETREAT,
  trackerApi,
  VENDOR_PRICE,
} from "./wedding-approvals.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

jest.mock("@ampm/ui", () => ({ ...jest.requireActual("@ampm/ui"), pickFile: jest.fn() }));

const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("writing an answer down for someone (AC-06.6)", () => {
  it("records a yes given on a call, with whose it is and how it came", async () => {
    const path = `${APPROVALS_PATH}/${PALACE.id}/decision`;
    const yes = { ...PALACE, status: "approved", answers: [answered()] };
    const api = trackerApi(priyasMe(), [PALACE], { routes: { [path]: () => ok(yes) } });
    await renderWithApi(page, api.fetch);
    await press("approvals-record");
    await press("record-answer-submit");
    expect(await screen.findByText("Choose who told you")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);

    await press("answer-who");
    await fireEvent.press(await screen.findByRole("radio", { name: /Ananya/ }));
    await fireEvent.changeText(screen.getByTestId("answer-note"), " On a call at noon ");
    await fireEvent.press(await screen.findByRole("button", { name: "Record Ananya’s yes" }));
    expect(await screen.findByText("Ananya’s yes is written down")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path,
        body: { approverUserId: ANANYA.id, decision: "approved", comment: "On a call at noon" },
      },
    ]);
  });

  it("keeps their message first, then names it, and doesn't send it twice", async () => {
    const letter = new Blob(["%PDF-1.4"]);
    jest.mocked(pickFile).mockResolvedValue({
      file: letter,
      mimeType: "application/pdf",
      sizeBytes: 2_400_000,
      name: "letter.pdf",
    });
    const at = `${APPROVALS_PATH}/${RETREAT.id}`;
    const answers = [
      failure("conflict", 409, "Look again"),
      ok({ ...RETREAT, status: "approved" }),
    ];
    const api = trackerApi(priyasMe(), [RETREAT], {
      routes: {
        [`${at}/evidence`]: () => ok({ documentId: AGREED.id }),
        [`${at}/decision`]: () => answers.shift() ?? failure("internal", 500),
      },
    });
    await renderWithApi(page, api.fetch);
    await press("approvals-record");
    expect(await screen.findByText("Kabir Malhotra is the one still to answer.")).toBeOnTheScreen();
    await press("answer-file");
    expect(await screen.findByText(/^letter\.pdf/)).toBeOnTheScreen();
    await press("record-answer-submit");
    expect(await screen.findByText("Look again")).toBeOnTheScreen();
    await press("record-answer-submit");
    expect(await screen.findByText("Kabir’s yes is written down")).toBeOnTheScreen();
    expect(written(api).map(({ path }) => path)).toEqual([
      `${at}/evidence`,
      `${at}/decision`,
      `${at}/decision`,
    ]);
    expect(written(api)[2]?.body).toMatchObject({ evidenceDocumentId: AGREED.id });
  });

  it("asks which one they answered where more than one waits", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), [PALACE, RETREAT]).fetch);
    await press("approvals-record");
    await press("record-answer-submit");
    expect(await screen.findByText("Choose what they answered")).toBeOnTheScreen();
    await press("answer-approval");
    await fireEvent.press(await screen.findByRole("radio", { name: /Bagh Mahal/ }));
    expect(await screen.findByText("Kabir Malhotra is the one still to answer.")).toBeOnTheScreen();
  });
});

describe("what was asked", () => {
  it("opens the line of the budget they were asked about, for how much (D-323)", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), [ASK]).fetch);
    await press(`approval-${ASK.id}`);
    const open = await screen.findByTestId("approval-open-record");
    expect(screen.getByText("Budget, ₹10,00,000, version 1, from Ishaan")).toBeOnTheScreen();
    expect(open).toHaveTextContent("Open the budget line");
    await fireEvent.press(open);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/budget/[lineId]",
      params: { projectId: WEDDING_ID, lineId: ASK.opens.entityId },
    });
  });

  it("opens the vendor whose price it was, there and where they asked for changes (D-332)", async () => {
    const vendorPage = {
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: VENDOR_PRICE.opens.entityId },
    };
    await renderWithApi(page, trackerApi(priyasMe(), [VENDOR_PRICE]).fetch);
    const changes = within(await screen.findByTestId("changes-asked"));
    expect(changes.getByText("“Without the album”")).toBeOnTheScreen();
    await fireEvent.press(changes.getByRole("link", { name: "Write version 2" }));
    await press(`approval-${VENDOR_PRICE.id}`);
    const open = await screen.findByTestId("approval-open-record");
    expect(open).toHaveTextContent("Open the vendor");
    await fireEvent.press(open);
    expect(mockPush.mock.calls).toEqual([[vendorPage], [vendorPage]]);
  });
});

describe("moving the day to answer by", () => {
  it("saves another day, and shows why the server refuses one", async () => {
    const path = `${APPROVALS_PATH}/${PALACE.id}`;
    const late = "The offer ends before that day. Choose an earlier one";
    const answers = [
      failure("validation_failed", 422, "Validation failed", [{ path: "answerBy", message: late }]),
      ok({ ...PALACE, answerBy: "2026-11-24" }),
    ];
    const api = trackerApi(priyasMe(), [PALACE], {
      routes: { [path]: () => answers.shift() ?? failure("internal", 500) },
    });
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByText("Raj Niwas Palace"));
    await press("answer-by-change");
    const field = await screen.findByTestId("answer-by");
    const type = async (day: string) => {
      await fireEvent.changeText(field, day);
      await fireEvent(field, "blur");
      await press("answer-by-move");
    };
    await type("1 December 2026");
    expect(await screen.findByText(late)).toBeOnTheScreen();
    await type("24 November 2026");
    expect(await screen.findByText("They have until 24 November")).toBeOnTheScreen();
    expect(written(api).map(({ body }) => body)).toEqual([
      { answerBy: "2026-12-01" },
      { answerBy: "2026-11-24" },
    ]);
  });
});
