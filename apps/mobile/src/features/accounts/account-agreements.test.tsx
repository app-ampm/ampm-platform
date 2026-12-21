import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  ACCOUNT_ID,
  AGREEMENT_ID,
  agreementFixture,
  ENQUIRY_ID,
  ok,
  pageOf,
  renderWithApi,
  SERVICE_TYPE_ID,
} from "../consultancy-admin/commercial.fixtures";
import { AccountAgreements } from "./account-agreements";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

const LIST = `GET /crm/service-agreements?accountId=${ACCOUNT_ID}`;
const DESIGN = agreementFixture({
  serviceKey: "design",
  serviceName: "Design",
  category: "design",
  hotelEnquiryId: null,
});
const CATALOGUE = {
  items: [{ id: SERVICE_TYPE_ID, serviceKey: "design", name: "Design", category: "design" }],
};

function render(items: readonly unknown[], canCreate = true) {
  return renderWithApi(<AccountAgreements accountId={ACCOUNT_ID} canRead canCreate={canCreate} />, {
    [LIST]: () => ok(pageOf(items)),
    "GET /crm/service-types": () => ok(CATALOGUE),
    "POST /crm/service-agreements": () => ok(DESIGN),
    [`PATCH /crm/service-agreements/${AGREEMENT_ID}/status`]: () =>
      ok({ ...DESIGN, status: "sent" }),
  });
}

describe("AccountAgreements (TW-15, D-240)", () => {
  beforeEach(() => mockPush.mockClear());

  it("drafts an agreement for any service from the account, with no enquiry", async () => {
    const sent = await render([]);
    expect(await screen.findByText(/^None yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("account-agreement-new"));
    await fireEvent.press(await screen.findByRole("button", { name: "Design" }));
    await fireEvent.changeText(screen.getByTestId("agreement-scope"), "Décor concept");
    await fireEvent.changeText(screen.getByTestId("agreement-fee"), "150000");
    await fireEvent.press(screen.getByRole("button", { name: "Fixed" }));
    await fireEvent.press(screen.getByRole("button", { name: "Draft agreement" }));
    await waitFor(() => expect(screen.queryByTestId("agreement-create-form")).toBeNull());
    expect(sent).toContainEqual(
      expect.objectContaining({
        method: "POST",
        body: expect.objectContaining({ accountId: ACCOUNT_ID, hotelEnquiryId: null }),
      }),
    );
  });

  it("works an agreement with no enquiry in its sheet", async () => {
    const sent = await render([DESIGN]);
    await fireEvent.press(await screen.findByTestId(`account-agreement-${AGREEMENT_ID}`));
    const sheet = await screen.findByTestId("account-agreement-sheet");
    await fireEvent.press(await within(sheet).findByRole("button", { name: "Send to client" }));
    await waitFor(() =>
      expect(sent).toContainEqual({
        method: "PATCH",
        path: `/crm/service-agreements/${AGREEMENT_ID}/status`,
        body: { status: "sent" },
      }),
    );
  });

  it("opens the enquiry for an agreement tied to one", async () => {
    await render([agreementFixture({ hotelEnquiryId: ENQUIRY_ID })]);
    await fireEvent.press(await screen.findByTestId(`account-agreement-${AGREEMENT_ID}`));
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
    expect(screen.queryByTestId("account-agreement-sheet")).toBeNull();
  });

  it("offers no New agreement to a reader who may not create one", async () => {
    await render([DESIGN], false);
    expect(await screen.findByText("Design")).toBeOnTheScreen();
    expect(screen.queryByTestId("account-agreement-new")).toBeNull();
  });
});
