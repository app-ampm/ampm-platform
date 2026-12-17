import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderWithApi } from "../../test/api";
import { ENQUIRY_DETAIL, ENQUIRY_ID, fakeApi, ok, type FakeCall } from "./consultancy.fixtures";
import { RequestSections } from "./request-sections";

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const DRAFT = { ...ENQUIRY_DETAIL, status: "draft" as const, events: [] };
const DISCARD = `DELETE /consultancy/enquiries/${ENQUIRY_ID}/draft`;

beforeEach(() => jest.clearAllMocks());

describe("a draft request's actions", () => {
  it("offers to finish the draft, and nothing a sent request has", async () => {
    await renderWithApi(<RequestSections enquiry={DRAFT} />, fakeApi({}));
    expect(screen.getByText("This request is a draft")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
    await fireEvent.press(screen.getByTestId("enquiry-draft-continue"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/requests/new",
      params: { draftId: ENQUIRY_ID },
    });
  });

  it("discards the draft once confirmed", async () => {
    const calls: FakeCall[] = [];
    await renderWithApi(
      <RequestSections enquiry={DRAFT} />,
      fakeApi({ [DISCARD]: ok({ id: ENQUIRY_ID }) }, calls),
    );
    await fireEvent.press(screen.getByTestId("enquiry-draft-discard"));
    const sheet = await screen.findByTestId("enquiry-draft-discard-sheet");
    await fireEvent.press(within(sheet).getByRole("button", { name: "Discard draft" }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/portal/requests"));
    expect(calls.some((call) => call.route === DISCARD)).toBe(true);
    await fireEvent.press(await screen.findByRole("button", { name: uiCopy.dismiss }));
  });
});
