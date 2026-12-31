import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  DECISION_ROUTE as DECISION,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi as enquiryApi,
  fail,
  fakeApi,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeCall,
} from "./consultancy.fixtures";
import { RequestDetailScreen } from "./request-detail-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

// A phone's window: one column (the desk's two are in request-detail-desktop.test).
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function renderDetail(fetchImpl: typeof fetch): Promise<void> {
  await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, fetchImpl);
}

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
});

const FIRST_ID = "018f0000-0000-7000-8000-0000000000c2";

/** A day is held together where its line breaks. */
const spaced = (line: string) =>
  line.replace(/(\d+ \w+(?: \d{4})?)$/, (day) => day.replaceAll(" ", "\u00A0"));

describe("RequestDetailScreen", () => {
  it("shows the loading skeleton while the enquiry is pending", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("request-detail-loading")).toBeOnTheScreen();
    expect(screen.getByText("Your hotel")).toBeOnTheScreen();
  });

  it("titles the enquiry with its hotel, and says how far it has come", async () => {
    await renderDetail(enquiryApi());
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.getByText("12 to 14 February 2027, for 300 guests")).toBeOnTheScreen();
    expect(screen.getByLabelText("Your yes, current step")).toBeOnTheScreen();
    const due = within(screen.getByTestId("enquiry-due"));
    expect(due.getByText(spaced("Needs your answer by 20 November 2099"))).toBeOnTheScreen();
    // The gold line says it all: no second sentence under it.
    expect(screen.queryByTestId("enquiry-standing")).toBeNull();
  });

  it("shows what AMPM last wrote, what was asked for, and what has happened", async () => {
    await renderDetail(enquiryApi());
    const summary = "The lawn is free on the 13th and holds 350 for a sangeet.";
    const message = within(await screen.findByTestId("enquiry-message"));
    expect(message.getByText(summary)).toBeOnTheScreen();
    expect(message.getByText("AMPM, 3 November")).toBeOnTheScreen();
    const asked = within(screen.getByTestId("enquiry-about"));
    expect(asked.getByText("12 to 14 February 2027")).toBeOnTheScreen();
    expect(asked.getByText("Sangeet, wedding, reception")).toBeOnTheScreen();
    const soFar = within(screen.getByTestId("enquiry-activity"));
    expect(soFar.getByText("Hotel responded")).toBeOnTheScreen();
    expect(soFar.getByText(summary)).toBeOnTheScreen();
  });

  it("names the help asked for as the catalogue does", async () => {
    const asked = { ...ENQUIRY_DETAIL, requestedServices: ["negotiation"] };
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(asked),
        "GET /consultancy/assistance-services": ok({
          items: [{ key: "negotiation", name: "Negotiate rates", chargeable: true }],
        }),
      }),
    );
    expect(await screen.findByText("Negotiate rates")).toBeOnTheScreen();
  });

  it("shows the shared proposal's client lines and total, and how long it stands", async () => {
    await renderDetail(enquiryApi());
    const paper = within(await screen.findByTestId(`proposal-${PROPOSAL_ID}`));
    expect(paper.getByRole("header", { name: "Proposal, version 2" })).toBeOnTheScreen();
    expect(paper.getByText("Price held until 20 November 2099")).toBeOnTheScreen();
    expect(paper.getByText("Rooms, 3 nights")).toBeOnTheScreen();
    expect(paper.getByText("₹46,80,000")).toBeOnTheScreen();
    expect(paper.getByText("₹70,50,000")).toBeOnTheScreen();
    expect(paper.getByText("Before taxes.")).toBeOnTheScreen();
  });

  it("accepts on a page of its own: one press here decides nothing (D-250)", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(enquiryApi({}, calls));
    await fireEvent.press(await screen.findByRole("link", { name: "Accept this proposal" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]/accept",
      params: { id: PROPOSAL_ID },
    });
    expect(calls.some((call) => call.route === DECISION)).toBe(false);
  });

  it("asks what should change before asking for it, and says no only when asked twice", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(enquiryApi({}, calls));
    await fireEvent.press(await screen.findByRole("button", { name: "Ask for changes" }));
    expect(await screen.findByText("What should change?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("proposal-changes-sheet-confirm"));
    expect(screen.getByText("Tell us what you’d like changed.")).toBeOnTheScreen();
    expect(calls.some((call) => call.route === DECISION)).toBe(false);
    expect(screen.getByText("The price is held until 20 November 2099")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Fewer rooms" }));
    await fireEvent.changeText(screen.getByTestId("proposal-changes-note"), "Ten rooms fewer ");
    await fireEvent.press(screen.getByTestId("proposal-changes-sheet-confirm"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: DECISION,
        body: { decision: "revision_requested", note: "Fewer rooms.\nTen rooms fewer" },
      }),
    );
    // A press while a decision is in flight is ignored, so wait for the first one to settle.
    await waitFor(() => expect(screen.queryByText("What should change?")).toBeNull());
    await fireEvent.press(screen.getByTestId("proposal-decline"));
    expect(await screen.findByText("Say no to this proposal?")).toBeOnTheScreen();
    expect(calls.filter((call) => call.route === DECISION)).toHaveLength(1);
    await fireEvent.press(screen.getByTestId("proposal-decline-sheet-confirm"));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: DECISION, body: { decision: "declined" } }),
    );
  });

  it("says so when an answer does not reach AMPM, and keeps the buttons", async () => {
    await renderDetail(enquiryApi({ [DECISION]: fail(500, "internal") }));
    await fireEvent.press(await screen.findByRole("button", { name: "Ask for changes" }));
    await fireEvent.changeText(screen.getByTestId("proposal-changes-note"), "Ten rooms fewer");
    await fireEvent.press(screen.getByTestId("proposal-changes-sheet-confirm"));
    expect(await screen.findByText("Your answer didn’t reach us. Try again.")).toBeOnTheScreen();
    expect(screen.getByTestId("proposal-changes-note").props.value).toBe("Ten rooms fewer");
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("link", { name: "Accept this proposal" })).toBeEnabled();
  });

  it("says what was asked once the client has asked for changes, with its comments still open", async () => {
    const asked = { ...SHARED_PROPOSAL, status: "revision_requested" as const };
    await renderDetail(
      enquiryApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([asked])) }),
    );
    expect(await screen.findByTestId("proposal-answered")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Accept this proposal" })).toBeNull();
    expect(await screen.findByTestId("proposal-comment-field")).toBeOnTheScreen();
  });

  it("opens an earlier version on its own page", async () => {
    const first = { ...SHARED_PROPOSAL, id: FIRST_ID, versionNumber: 1, status: "superseded" };
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([SHARED_PROPOSAL, first])),
      }),
    );
    await fireEvent.press(await screen.findByTestId(`version-${FIRST_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: FIRST_ID },
    });
  });

  it("keeps a failed proposals load visible as an error, not as no proposal", async () => {
    await renderDetail(
      enquiryApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: fail(500, "internal") }),
    );
    expect(await screen.findByText("We couldn’t load the proposal")).toBeOnTheScreen();
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  // Denial equals absence (security.md): the API's 404 for a sub-resource the client may not see is
  // the same as for one that does not exist, so the section hides instead of offering a retry.
  it("hides a section the API answers with a 404, and keeps the rest of the enquiry", async () => {
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: fail(404, "not_found"),
      }),
    );
    expect(await screen.findByText("Sangeet, wedding, reception")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("proposal-loading")).toBeNull());
    expect(screen.queryByText("We couldn’t load the proposal")).toBeNull();
    expect(screen.queryByText(uiCopy.error.title)).toBeNull();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
  });

  it("shows not found for an enquiry outside the client's reach", async () => {
    await renderDetail(fakeApi({}));
    expect(await screen.findByText("We can’t find this enquiry")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderDetail(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("lets the client add their own note to the enquiry (PATCH /consultancy/enquiries/:id)", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(
      enquiryApi(
        {
          [`PATCH /consultancy/enquiries/${ENQUIRY_ID}`]: ok({
            ...ENQUIRY_DETAIL,
            notesClient: "We can be flexible on the dates.",
          }),
        },
        calls,
      ),
    );
    // ENQUIRY_DETAIL carries no note, so the affordance is "Add a note"; it opens the editor sheet.
    await fireEvent.press(await screen.findByRole("button", { name: "Add a note" }));
    await fireEvent.changeText(
      await screen.findByLabelText("Your note"),
      "We can be flexible on the dates.",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: `PATCH /consultancy/enquiries/${ENQUIRY_ID}`,
        body: { notesClient: "We can be flexible on the dates." },
      }),
    );
  });

  it("clears the note when the field is saved blank (notesClient: null)", async () => {
    const calls: FakeCall[] = [];
    const withNote = { ...ENQUIRY_DETAIL, notesClient: "an old note" };
    await renderDetail(
      enquiryApi(
        {
          [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(withNote),
          [`PATCH /consultancy/enquiries/${ENQUIRY_ID}`]: ok({ ...withNote, notesClient: null }),
        },
        calls,
      ),
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Edit your note" }));
    await fireEvent.changeText(await screen.findByLabelText("Your note"), "   ");
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: `PATCH /consultancy/enquiries/${ENQUIRY_ID}`,
        body: { notesClient: null },
      }),
    );
  });

  it("shows a closed enquiry's note read-only, with no editor (the API makes it read-only)", async () => {
    const closed = {
      ...ENQUIRY_DETAIL,
      status: "closed" as const,
      outcome: "no_availability" as const,
      notesClient: "we went another way",
    };
    await renderDetail(enquiryApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(closed) }));
    expect(await screen.findByText("we went another way")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit your note" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a note" })).toBeNull();
  });

  it("lets the client withdraw a live enquiry, after confirming (POST .../withdraw)", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(
      enquiryApi(
        {
          [`POST /consultancy/enquiries/${ENQUIRY_ID}/withdraw`]: ok({
            ...ENQUIRY_DETAIL,
            status: "closed",
            outcome: "withdrawn",
          }),
        },
        calls,
      ),
    );
    await fireEvent.press(await screen.findByTestId("enquiry-withdraw"));
    await fireEvent.press(await screen.findByTestId("enquiry-withdraw-sheet-confirm"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: `POST /consultancy/enquiries/${ENQUIRY_ID}/withdraw`,
        body: undefined,
      }),
    );
  });

  it("offers no withdraw on a confirmed booking (not client-withdrawable)", async () => {
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok({
          ...ENQUIRY_DETAIL,
          status: "confirmed",
        }),
      }),
    );
    expect(await screen.findByText("The Lake Pavilion is booked")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
  });

  it("goes back from its header, or to the enquiries when nothing is behind", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    await fireEvent.press(screen.getByRole("button", { name: "My enquiries" }));
    expect(mockRouter.back).toHaveBeenCalled();
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "My enquiries" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/portal/requests");
  });
});
