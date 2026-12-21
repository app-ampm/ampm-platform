import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor } from "../../test/render";
import { renderWithApi } from "../../test/api";
import {
  DECISION_ROUTE as DECISION,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi as enquiryApi,
  fail,
  fakeApi,
  ok,
  type FakeCall,
} from "./consultancy.fixtures";
import { RequestDetailScreen } from "./request-detail-screen";

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

// A phone's window: the enquiry on its own page (the desktop arrangement is request-detail-desktop.test).
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function renderDetail(fetchImpl: typeof fetch): Promise<void> {
  await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, fetchImpl);
}

beforeEach(() => jest.clearAllMocks());

describe("RequestDetailScreen", () => {
  it("shows the loading skeleton while the enquiry is pending", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("request-detail-loading")).toBeOnTheScreen();
    expect(screen.getByText("Hotel request")).toBeOnTheScreen();
  });

  it("titles the request with its hotel, its status and where it stands", async () => {
    await renderDetail(enquiryApi());
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    // The chip's word, and the stepper's steps each read with their state.
    expect(screen.getByLabelText("Your decision")).toBeOnTheScreen();
    expect(screen.getByLabelText("Proposal shared, done")).toBeOnTheScreen();
    expect(screen.getByLabelText("Your decision, current step")).toBeOnTheScreen();
    expect(screen.getByText("12–14 FEB 2027 · 300 guests · 80 rooms")).toBeOnTheScreen();
    expect(screen.getByText("Sangeet, wedding, reception")).toBeOnTheScreen();
    expect(
      screen.getByText("The lawn is free on the 13th and holds 350 for a sangeet."),
    ).toBeOnTheScreen();
  });

  it("shows the shared proposal's lines and client total", async () => {
    await renderDetail(enquiryApi());
    expect(await screen.findByText("Proposal, version 2")).toBeOnTheScreen();
    expect(screen.getByText("Awaiting your decision")).toBeOnTheScreen();
    expect(screen.getByText("Rooms, 3 nights × 80")).toBeOnTheScreen();
    expect(screen.getByText("₹46,80,000")).toBeOnTheScreen();
    expect(screen.getByText("₹70,50,000")).toBeOnTheScreen();
  });

  it("records an acceptance through the decision endpoint", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(enquiryApi({}, calls));
    await fireEvent.press(await screen.findByRole("button", { name: "Accept proposal" }));
    // One tap only asks (D-250); the yes in the sheet records it.
    expect(await screen.findByText("Accept this proposal?")).toBeOnTheScreen();
    expect(calls.some((call) => call.route === DECISION)).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Yes, accept it" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: DECISION, body: { decision: "accepted" } }),
    );
  });

  it("asks for a revision, or declines, through the same endpoint", async () => {
    const calls: FakeCall[] = [];
    await renderDetail(enquiryApi({}, calls));
    await fireEvent.press(await screen.findByRole("button", { name: "Request a revision" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: DECISION, body: { decision: "revision_requested" } }),
    );
    // A press while a decision is in flight is ignored, so wait for the first one to settle.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Request a revision" })).not.toBeBusy(),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Decline" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, decline it" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: DECISION, body: { decision: "declined" } }),
    );
  });

  it("keeps a failed proposals load visible as an error, not as no proposal", async () => {
    await renderDetail(
      enquiryApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: fail(500, "internal") }),
    );
    expect(await screen.findByText("Proposals")).toBeOnTheScreen();
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  // Denial equals absence (security.md): the API's 404 for a sub-resource the client may not see is
  // the same as for one that does not exist, so the section hides instead of offering a retry.
  it("hides a section the API answers with a 404, and keeps the rest of the request", async () => {
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: fail(404, "not_found"),
      }),
    );
    expect(await screen.findByText("Sangeet, wedding, reception")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText("Proposals")).toBeNull());
    expect(screen.queryByText(uiCopy.error.title)).toBeNull();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
  });

  it("shows not found for an enquiry outside the client's reach", async () => {
    await renderDetail(fakeApi({}));
    expect(await screen.findByText("Request not found")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderDetail(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("lets the client add their own note to the request (PATCH /consultancy/enquiries/:id)", async () => {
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
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
  });

  it("goes back from its header", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
