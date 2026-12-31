import { pickFile } from "@ampm/ui";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ASK } from "../wedding-budget/wedding-budget.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  AGREED,
  ANANYA,
  answered,
  APPROVALS_PATH,
  KABIR,
  PALACE,
  RETREAT,
  STANDING_PATH,
  TO_CHANGE,
  trackerApi,
  VENDOR_PRICE,
} from "./wedding-approvals.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

jest.mock("@ampm/ui", () => ({ ...jest.requireActual("@ampm/ui"), pickFile: jest.fn() }));

const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const EVERY = [PALACE, RETREAT, AGREED, TO_CHANGE];
const HELD = weddingFixture({
  status: "on_hold",
  hold: { reason: "Waiting for a payment", clientMessage: null, statusBefore: "approvals" },
});

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("the Approvals tab (TW-43, D-318)", () => {
  it.each([1440, 390])("shows what waits, then what they said, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, trackerApi(priyasMe(), EVERY).fetch);
    expect(await screen.findByText("Two with the client")).toBeOnTheScreen();
    const list = within(screen.getByTestId(width > 700 ? "approvals-table" : "approvals-rows"));
    for (const chip of ["Chase", "Waiting for Kabir", "Yes, from Kabir", "Changes asked"]) {
      expect(list.getByText(chip)).toBeOnTheScreen();
    }
    expect(screen.getByText("“Sixty rooms, please”")).toBeOnTheScreen();
    await press("approvals-view-decided");
    expect(screen.queryByText("Raj Niwas Palace")).toBeNull();
    expect(screen.getAllByText("Gulmohar House").length).toBeGreaterThan(0);
    await press("approvals-view-waiting");
    expect(screen.queryByText("Gulmohar House")).toBeNull();
  });

  it("reminds them of everything in one press, and says who heard", async () => {
    const api = trackerApi(priyasMe(), EVERY, {
      routes: { [`${STANDING_PATH}/reminder`]: () => ok({ reminded: 2 }) },
    });
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Remind them about 2" }));
    expect(await screen.findByText("They each have a reminder")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ method: "POST", path: `${STANDING_PATH}/reminder` }]);
  });

  it("says a reminder has gone today instead of sending another", async () => {
    const reminded = { ...PALACE, remindedAt: TODAY };
    await renderWithApi(page, trackerApi(priyasMe(), [reminded]).fetch);
    expect(await screen.findByRole("button", { name: "Reminded today" })).toBeDisabled();
  });

  it("opens one with who has answered and what shows it, and the enquiry it is worked on", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), [AGREED]).fetch);
    await fireEvent.press(await screen.findByText("Gulmohar House"));
    const kabir = within(await screen.findByTestId(`answer-${KABIR.id}`));
    expect(kabir.getByText("Said yes, 5 Nov. Written down by Priya Manager")).toBeOnTheScreen();
    expect(kabir.getByText("“On a call, 5 Nov at noon”")).toBeOnTheScreen();
    expect(kabir.getByText("Open their message")).toBeOnTheScreen();
    expect(screen.queryByTestId("record-answer-start")).toBeNull();
    await press("approval-open-record");
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${AGREED.opens.entityId}`);
  });

  it("shows an empty tab and what puts something on it", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), [], { key: "not_asked" }).fetch);
    expect((await screen.findAllByText("Nothing asked yet")).length).toBe(2);
    expect(screen.queryByTestId("approvals-remind")).toBeNull();
    expect(screen.queryByTestId("approvals-record")).toBeNull();
  });

  it("says so and tries again when it did not load", async () => {
    const api = trackerApi(priyasMe(), EVERY, {
      routes: { [STANDING_PATH]: () => failure("internal", 500) },
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });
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
    await fireEvent.press(await screen.findByText(ASK.title));
    const open = await screen.findByTestId("approval-open-record");
    // In the table, and over it in the sheet.
    expect(screen.getAllByText("Budget, ₹10,00,000, version 1, from Ishaan")).toHaveLength(2);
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
    const table = within(screen.getByTestId("approvals-table"));
    await fireEvent.press(table.getByText(VENDOR_PRICE.title));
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
    expect(await screen.findByText("They have until 24 Nov")).toBeOnTheScreen();
    expect(written(api).map(({ body }) => body)).toEqual([
      { answerBy: "2026-12-01" },
      { answerBy: "2026-11-24" },
    ]);
  });
});

describe("moving a wedding on (matrix §7)", () => {
  const WITH_CLIENT = weddingFixture({ status: "approvals" });

  it("says what is still to come while a key approval is open", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), [PALACE], { wedding: WITH_CLIENT }).fetch);
    expect(await screen.findByText("They haven’t said yes to the hotel yet.")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-get-ready")).toBeNull();
  });

  it("starts getting ready once they are in, by the wedding's Project Manager", async () => {
    const path = `/projects-admin/weddings/${WEDDING_ID}/get-ready`;
    const api = trackerApi(priyasMe(), [AGREED], {
      key: "approved",
      wedding: WITH_CLIENT,
      routes: { [path]: () => ok(weddingFixture({ status: "pre_production" })) },
    });
    await renderWithApi(page, api.fetch);
    await press("wedding-get-ready");
    await press("wedding-move-confirm");
    expect(await screen.findByText("The wedding is getting ready")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ path, body: {} }]);
    await waitFor(() => expect(screen.queryByTestId("wedding-can-get-ready")).toBeNull());
  });

  it("tells the Super Admin that it may, and leaves it to the Project Manager", async () => {
    const api = trackerApi(weddingsMe(["SA"]), [AGREED], { key: "approved", wedding: WITH_CLIENT });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("wedding-can-get-ready")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-get-ready")).toBeNull();
  });
});

describe("who may do what", () => {
  it("lets the creative team read, and chase nobody while the wedding is on hold", async () => {
    await renderWithApi(page, trackerApi(priyasMe(), EVERY, { wedding: HELD }).fetch);
    expect(await screen.findByText("Two with the client")).toBeOnTheScreen();
    expect(screen.queryByTestId("approvals-remind")).toBeNull();
    expect(screen.queryByTestId("approvals-record")).toBeNull();
    await fireEvent.press(screen.getByText("Raj Niwas Palace"));
    expect(await screen.findByTestId(`answer-${ANANYA.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("answer-by-change")).toBeNull();
    expect(screen.queryByTestId("record-answer-start")).toBeNull();
  });

  it("keeps the tab from a role that reads no approvals", async () => {
    await renderWithApi(page, trackerApi(weddingsMe(["HT"]), EVERY).fetch);
    expect(await screen.findByText("Approvals aren’t part of your role")).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Approvals" })).toBeNull();
  });
});

describe("the band on the wedding's own page (Admin-Wedding)", () => {
  const overview = <WeddingScreen projectId={WEDDING_ID} />;

  it("says how many decisions are with the family, and which has waited longest", async () => {
    await renderWithApi(overview, trackerApi(priyasMe(), EVERY).fetch);
    expect(await screen.findByText("Two decisions are with the family")).toBeOnTheScreen();
    expect(
      await screen.findByText("Raj Niwas Palace has waited longest, 4 days."),
    ).toBeOnTheScreen();
    await press("wedding-to-chase");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/approvals",
      params: { projectId: WEDDING_ID },
    });
  });

  it("gives way to a hold, and to someone who reads no approvals", async () => {
    const held = trackerApi(priyasMe(), EVERY, { wedding: HELD });
    await renderWithApi(overview, held.fetch);
    expect(await screen.findByTestId("wedding-on-hold")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-with-family")).toBeNull();
    expect(held.sent.some(({ path }) => path === STANDING_PATH)).toBe(false);
  });
});
