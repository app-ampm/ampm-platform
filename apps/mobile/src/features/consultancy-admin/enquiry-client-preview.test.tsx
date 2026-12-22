import type { HotelProposalInternalView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { screen, within } from "../../test/render";
import { ENQUIRY_DETAIL, ENQUIRY_ID, fail, fakeApi, ok } from "../consultancy/consultancy.fixtures";
import { pageOf, proposalFixture } from "./commercial.fixtures";
import { EnquiryClientPreviewScreen } from "./enquiry-client-preview-screen";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const PREVIEW = `GET /consultancy-admin/enquiries/${ENQUIRY_ID}/preview`;
const PROPOSALS = "GET /consultancy-admin/proposals";

const renderPreview = (routes: Parameters<typeof fakeApi>[0]) =>
  renderWithApi(<EnquiryClientPreviewScreen enquiryId={ENQUIRY_ID} />, fakeApi(routes));

const withProposal = (status: HotelProposalInternalView["status"]) =>
  renderPreview({
    [PREVIEW]: ok(ENQUIRY_DETAIL),
    [PROPOSALS]: ok(pageOf([proposalFixture({ status })])),
  });

describe("EnquiryClientPreviewScreen", () => {
  it("shows the client's view of the enquiry, read-only, under the preview notice", async () => {
    await renderPreview({
      [PREVIEW]: ok({ ...ENQUIRY_DETAIL, notesClient: "We can move by a week." }),
    });
    expect(await screen.findByTestId("enquiry-preview-notice")).toBeOnTheScreen();
    expect(screen.getByText("We can move by a week.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Edit your note")).toBeNull();
    // Said over the enquiry, and again in what has happened.
    expect(screen.getAllByText(/The lawn is free on the 13th/)).not.toHaveLength(0);
  });

  it("draws the proposal from the client's copy: none of what is the team's is on the page", async () => {
    await withProposal("shared");
    const proposal = await screen.findByTestId("preview-proposal");
    expect(within(proposal).getByText("₹18,50,000")).toBeOnTheScreen();
    expect(within(proposal).queryByText("Not sent yet")).toBeNull();
    for (const kept of [/₹17,00,000/, /₹1,50,000/, /Hotel commission/, uiCopy.internalPanel.label])
      expect(screen.queryByText(kept)).toBeNull();
    // How the client answers is theirs alone to press.
    expect(within(proposal).queryByRole("button")).toBeNull();
    expect(within(proposal).queryByRole("link")).toBeNull();
  });

  it("says that a draft has not reached the client", async () => {
    await withProposal("draft");
    const proposal = await screen.findByTestId("preview-proposal");
    expect(within(proposal).getByText("Not sent yet")).toBeOnTheScreen();
    expect(
      within(proposal).getByText("This is how it will read once you send it."),
    ).toBeOnTheScreen();
  });

  it("says when the enquiry is not there", async () => {
    await renderPreview({ [PREVIEW]: fail(404, "not_found") });
    expect(await screen.findByText("Enquiry not found")).toBeOnTheScreen();
  });
});
