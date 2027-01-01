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
import { hotelTeamMeFixture } from "../consultancy-admin/consultancy-admin.test-utils";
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
const NEGOTIATION_TYPE = {
  id: "018f0000-0000-7000-8000-0000000000c7",
  serviceKey: "negotiation",
  name: "Rate negotiation",
  category: "hotel_assistance",
};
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

/** The panel for someone with the Hotel team's role, beside any others given. */
function renderForHotelTeam(items: readonly unknown[], otherRoles: readonly "FA"[] = []) {
  return renderWithApi(
    <AccountAgreements accountId={ACCOUNT_ID} canRead canCreate hotelOnly={!otherRoles.length} />,
    {
      "GET /me": () => ok({ ...hotelTeamMeFixture(), roles: ["HT", ...otherRoles] }),
      [LIST]: () => ok(pageOf(items)),
      "GET /crm/service-types": () => ok({ items: [...CATALOGUE.items, NEGOTIATION_TYPE] }),
    },
  );
}

describe("AccountAgreements for the Hotel team (§5.2 row 159)", () => {
  it("says it is about hotel services, and offers only those to draft", async () => {
    await renderForHotelTeam([]);
    expect(await screen.findByText(/^No hotel service agreements yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("account-agreement-new"));
    await fireEvent.press(await screen.findByTestId("agreement-service"));
    expect(
      await screen.findByTestId(`agreement-service-option-${NEGOTIATION_TYPE.id}`),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId(`agreement-service-option-${SERVICE_TYPE_ID}`)).toBeNull();
  });

  it("works a hotel service's agreement that has no enquiry", async () => {
    await renderForHotelTeam([agreementFixture({ hotelEnquiryId: null })]);
    await fireEvent.press(await screen.findByTestId(`account-agreement-${AGREEMENT_ID}`));
    const sheet = await screen.findByTestId("account-agreement-sheet");
    expect(await within(sheet).findByRole("button", { name: "Send to client" })).toBeOnTheScreen();
  });

  it("offers no move on another service's agreement to someone who only reads it", async () => {
    // Finance reads every agreement; the Hotel team's role changes only the hotel ones.
    await renderForHotelTeam([DESIGN], ["FA"]);
    await fireEvent.press(await screen.findByTestId(`account-agreement-${AGREEMENT_ID}`));
    const sheet = await screen.findByTestId("account-agreement-sheet");
    expect(await within(sheet).findByText(/^A draft\./)).toBeOnTheScreen();
    expect(within(sheet).queryByRole("button", { name: "Send to client" })).toBeNull();
  });
});

describe("AccountAgreements (TW-15, D-240)", () => {
  beforeEach(() => mockPush.mockClear());

  it("drafts an agreement for any service from the account, with no enquiry", async () => {
    const sent = await render([]);
    expect(await screen.findByText(/^None yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("account-agreement-new"));
    await fireEvent.press(await screen.findByTestId("agreement-service"));
    await fireEvent.press(await screen.findByTestId(`agreement-service-option-${SERVICE_TYPE_ID}`));
    await fireEvent.changeText(screen.getByTestId("agreement-scope"), "Décor concept");
    await fireEvent.changeText(screen.getByTestId("agreement-fee"), "150000");
    await fireEvent.press(screen.getByTestId("agreement-fee-structure"));
    await fireEvent.press(await screen.findByTestId("agreement-fee-structure-option-fixed"));
    await fireEvent.press(screen.getByRole("button", { name: "Draft agreement" }));
    await waitFor(() => expect(screen.queryByTestId("agreement-create-form")).toBeNull());
    expect(sent).toContainEqual(
      expect.objectContaining({
        method: "POST",
        body: expect.objectContaining({ accountId: ACCOUNT_ID, hotelEnquiryId: null }),
      }),
    );
  });

  it("waits for the service, the words, the fee and how it is charged", async () => {
    const sent = await render([]);
    await fireEvent.press(await screen.findByTestId("account-agreement-new"));
    const submit = await screen.findByRole("button", { name: "Draft agreement" });
    expect(submit).toBeDisabled();
    // The fee is the team's to type: nothing stands in its place.
    expect(screen.getByTestId("agreement-fee")).toHaveDisplayValue("");
    await fireEvent.changeText(screen.getByTestId("agreement-scope"), "Décor concept");
    await fireEvent.changeText(screen.getByTestId("agreement-fee"), "150000");
    expect(screen.getByRole("button", { name: "Draft agreement" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByTestId("agreement-create-form")).toBeNull();
    expect(sent.some(({ method }) => method === "POST")).toBe(false);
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
