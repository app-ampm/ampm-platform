import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderWithApi } from "../../test/api";
import { ENQUIRY_DETAIL, ENQUIRY_ID, fakeApi, ok, type FakeCall } from "./consultancy.fixtures";
import { EnquiryDetail } from "./enquiry-detail";

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const DRAFT = { ...ENQUIRY_DETAIL, status: "draft" as const, events: [] };
const DISCARD = `DELETE /consultancy/enquiries/${ENQUIRY_ID}/draft`;

beforeEach(() => jest.clearAllMocks());

describe("a draft enquiry", () => {
  it("offers to finish the draft, and nothing a sent enquiry has", async () => {
    const calls: FakeCall[] = [];
    await renderWithApi(<EnquiryDetail enquiry={DRAFT} />, fakeApi({}, calls));
    expect(screen.getByText("This enquiry isn’t sent yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
    expect(screen.queryByTestId("enquiry-standing")).toBeNull();
    // AMPM has not seen it, so there is nothing of AMPM's to ask for.
    expect(calls.some(({ route }) => /proposals|visits|milestones/.test(route))).toBe(false);
    await fireEvent.press(screen.getByTestId("enquiry-draft-continue"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/requests/new",
      params: { draftId: ENQUIRY_ID },
    });
  });

  it("throws the draft away once confirmed", async () => {
    const calls: FakeCall[] = [];
    await renderWithApi(
      <EnquiryDetail enquiry={DRAFT} />,
      fakeApi({ [DISCARD]: ok({ id: ENQUIRY_ID }) }, calls),
    );
    await fireEvent.press(screen.getByTestId("enquiry-draft-discard"));
    const sheet = await screen.findByTestId("enquiry-draft-discard-sheet");
    await fireEvent.press(within(sheet).getByRole("button", { name: "Throw it away" }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/portal/requests"));
    expect(calls.some((call) => call.route === DISCARD)).toBe(true);
    await fireEvent.press(await screen.findByRole("button", { name: uiCopy.dismiss }));
  });
});
