import type { WeddingClientRecords } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { WeddingScreen } from "./wedding-screen";
import {
  AGREEMENT_ID,
  ENQUIRY_ID,
  failure,
  NO_RECORDS,
  ok,
  renderWithApi,
  SAVED_ID,
  setupFixture,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "./weddings.test-utils";

/* What the client has with AMPM that is on no wedding yet, added to this one by hand (D-347). */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
const RECORDS = `${WEDDING}/records`;
const { savedHotels, enquiries, serviceAgreements } = setupFixture();
const THREE = { savedHotels, enquiries, serviceAgreements };
const COUNTED = { savedHotels: 0, enquiries: 1, serviceAgreements: 1, bookingMilestones: 0 };

/** The wedding's page for someone in this role, their client having these; what is added is gone after. */
const openPage = async (
  role: "SA" | "SM",
  records: WeddingClientRecords,
  wedding = weddingFixture(),
) => {
  let left = records;
  const api = weddingsApi(weddingsMe([role]), {
    [WEDDING]: () => ok(wedding),
    [RECORDS]: (init) => {
      if (init?.method !== "POST") return ok(left);
      left = NO_RECORDS;
      return ok(COUNTED);
    },
  });
  await renderWithApi(<WeddingScreen projectId={WEDDING_ID} />, api.fetch);
  await screen.findByText("None for this wedding.");
  return api;
};
const asked = (api: ReturnType<typeof weddingsApi>) =>
  api.sent.filter(({ path }) => path === RECORDS);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(TODAY));

describe("adding what else the client has to a wedding", () => {
  it("adds only what is ticked, and then has nothing more to add", async () => {
    const api = await openPage("SA", THREE);
    await press("wedding-add-records");
    const sheet = within(await screen.findByTestId("records-sheet"));
    expect(sheet.getByText("Hotel enquiries")).toBeOnTheScreen();
    expect(sheet.getByText("Saved hotels")).toBeOnTheScreen();
    expect(screen.getByText("Tick one first")).toBeOnTheScreen();
    await press(`wedding-takes-${ENQUIRY_ID}`);
    await press(`wedding-takes-${SAVED_ID}`);
    await press(`wedding-takes-${SAVED_ID}`);
    await press(`wedding-takes-${AGREEMENT_ID}`);
    await press("records-add");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: RECORDS,
      body: {
        savedHotelIds: [],
        enquiryIds: [ENQUIRY_ID],
        serviceAgreementIds: [AGREEMENT_ID],
      },
    });
    expect(await screen.findByText("They’re on this wedding now")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("wedding-add-records")).toBeNull());
  });

  it("needs no tick for one alone, and says when the family will approve its offer", async () => {
    const offered = enquiries.map((enquiry) => ({
      ...enquiry,
      status: "client_decision" as const,
    }));
    const api = await openPage("SA", { ...NO_RECORDS, enquiries: offered });
    await press("wedding-add-records");
    expect(await screen.findByTestId("records-offer-note")).toBeOnTheScreen();
    await press("records-add");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ enquiryIds: [ENQUIRY_ID] });
    expect(await screen.findByText("It’s on this wedding now")).toBeOnTheScreen();
  });

  it("keeps the sheet open and says why when one went elsewhere meanwhile", async () => {
    const message = "One of these is on another wedding or is no longer there. Look again.";
    const api = weddingsApi(weddingsMe(["SA"]), {
      [RECORDS]: (init) =>
        init?.method === "POST"
          ? failure("validation_failed", 400, message)
          : ok({ ...NO_RECORDS, enquiries }),
    });
    await renderWithApi(<WeddingScreen projectId={WEDDING_ID} />, api.fetch);
    await press("wedding-add-records");
    await press("records-add");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByTestId("records-add")).toBeOnTheScreen();
  });

  it("offers nothing when there is nothing", async () => {
    const none = await openPage("SA", NO_RECORDS);
    await waitFor(() => expect(asked(none)).toHaveLength(1));
    expect(screen.queryByTestId("wedding-add-records")).toBeNull();
  });

  it.each([
    ["who may not edit it", "SM", weddingFixture()],
    ["one that is closed", "SA", weddingFixture({ status: "closed" })],
  ] as const)("doesn't ask for %s", async (_, role, wedding) => {
    const api = await openPage(role, THREE, wedding);
    expect(asked(api)).toHaveLength(0);
    expect(screen.queryByTestId("wedding-add-records")).toBeNull();
  });
});
