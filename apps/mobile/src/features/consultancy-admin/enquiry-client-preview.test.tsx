import { renderWithApi } from "../../test/api";
import { screen } from "../../test/render";
import { ENQUIRY_DETAIL, ENQUIRY_ID, fail, fakeApi, ok } from "../consultancy/consultancy.fixtures";
import { EnquiryClientPreviewScreen } from "./enquiry-client-preview-screen";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const PREVIEW = `GET /consultancy-admin/enquiries/${ENQUIRY_ID}/preview`;

describe("EnquiryClientPreviewScreen", () => {
  it("shows the client's view of the enquiry, read-only, under the preview notice", async () => {
    const enquiry = { ...ENQUIRY_DETAIL, notesClient: "We can move by a week." };
    await renderWithApi(
      <EnquiryClientPreviewScreen enquiryId={ENQUIRY_ID} />,
      fakeApi({ [PREVIEW]: ok(enquiry) }),
    );
    expect(await screen.findByTestId("enquiry-preview-notice")).toBeOnTheScreen();
    expect(screen.getByText("We can move by a week.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Edit your note")).toBeNull();
    expect(screen.getByText(/The lawn is free on the 13th/)).toBeOnTheScreen();
  });

  it("says when the enquiry is not there", async () => {
    await renderWithApi(
      <EnquiryClientPreviewScreen enquiryId={ENQUIRY_ID} />,
      fakeApi({ [PREVIEW]: fail(404, "not_found") }),
    );
    expect(await screen.findByText("Enquiry not found")).toBeOnTheScreen();
  });
});
