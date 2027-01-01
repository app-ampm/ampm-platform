import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe, THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import { failure, renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import {
  actFixture,
  DHOL,
  DJ,
  GENERATOR,
  GOLD_SOUND,
  HALDI_ID,
  MICS,
  PRODUCTION,
  productionApi,
  productionFixture,
  productionOf,
  SANGEET_ID,
} from "./production.test-utils";
import { WeddingProductionPage } from "./wedding-production-page";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingProductionPage wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(`^${name}`) }));
};

beforeEach(() => {
  setToday(THE_WEEK_BEFORE);
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("who performs and what the stage needs (TW-64, D-405)", () => {
  it.each([390, 1440])("stand a function at a time, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, productionApi(dayMe("PM")).fetch);
    const panel = within(await screen.findByTestId(`production-of-${SANGEET_ID}`));
    for (const text of [
      "Saturday 13 February, 19:30. Lakeside Lawn",
      "1 of 2 acts booked. 1 of 2 things tested.",
      "Sangeet set",
      "DJ Ravi, through Gold Sound",
      "21:00 to 00:30",
      "Room 104, dinner for four",
      "No one yet",
      "Cordless microphones",
      "Sound, by 13 February, 16:00",
      "Priya Manager, from Gold Sound",
      "Delivered",
      "Tested",
    ]) {
      expect(panel.getByText(text)).toBeOnTheScreen();
    }
    expect(panel.getByTestId(`thing-${MICS.id}-open`)).toHaveProp(
      "accessibilityLabel",
      "Cordless microphones, Sound, by 13 February, 16:00, How many: 4, Who sees to it: Priya Manager, from Gold Sound, Delivered",
    );
    await press(`production-functions-${HALDI_ID}`);
    const quiet = within(await screen.findByTestId(`production-of-${HALDI_ID}`));
    expect(quiet.getByText("Nobody performs yet.")).toBeOnTheScreen();
    expect(quiet.getByText("Nothing is written down yet.")).toBeOnTheScreen();
  });

  it("take one more act, with who brings it and when", async () => {
    const api = productionApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press(`acts-of-${SANGEET_ID}-add`);
    await press("act-save");
    expect(await screen.findByText("Say what is performed")).toBeOnTheScreen();
    await type("act-performance", "Shehnai, live");
    await choose("act-vendor", "Gold Sound");
    await press("act-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${PRODUCTION}/artists`,
      body: {
        functionId: SANGEET_ID,
        performance: "Shehnai, live",
        artistName: null,
        vendorOptionId: GOLD_SOUND.optionId,
        startsAt: null,
      },
    });
    expect(await screen.findByText("Added to the Sangeet")).toBeOnTheScreen();
  });

  it("change an act by what was changed, and say how far it is in place", async () => {
    const api = productionApi(dayMe("VC"));
    await renderWithApi(page, api.fetch);
    await press(`act-${DJ.id}-open`);
    await press(`act-${DJ.id}-change`);
    await type("act-travel", "One van");
    await press("act-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `${PRODUCTION}/artists/${DJ.id}`,
      body: { travel: "One van" },
    });
    await choose(`act-${DJ.id}-standing`, "Performed");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api)[1]).toMatchObject({
      method: "PUT",
      path: `${PRODUCTION}/artists/${DJ.id}/status`,
      body: { status: "performed", version: 2 },
    });
  });

  it("move a thing on by one step, and say which check it ticks", async () => {
    const api = productionApi(dayMe("HL"));
    await renderWithApi(page, api.fetch);
    await press(`thing-${MICS.id}-open`);
    expect(await screen.findByText("Two spare batteries each")).toBeOnTheScreen();
    expect(
      screen.getByText("Once it is tested, “Sound check” is ticked by itself."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "It is up" }));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${PRODUCTION}/items/${MICS.id}/status`,
      body: { status: "installed", version: 3 },
    });
  });

  it("take one more thing, with whose it is and the check behind it", async () => {
    const api = productionApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press(`things-of-${SANGEET_ID}-add`);
    await type("thing-description", "Follow spots");
    await type("thing-quantity", "2");
    await choose("thing-owner", "Kabir Hospitality");
    await choose("thing-check", "Sound check");
    await press("thing-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${PRODUCTION}/items`,
      body: { functionId: SANGEET_ID, description: "Follow spots", quantity: 2, readyBy: null },
    });
  });

  it("fold away what was called off and what is down again", async () => {
    const functions = [
      productionOf({
        artists: [DJ, actFixture({ id: DHOL.id, performance: "Band", status: "cancelled" })],
        items: [MICS, { ...GENERATOR, status: "struck" }],
      }),
    ];
    await renderWithApi(page, productionApi(dayMe("PM"), productionFixture({ functions })).fetch);
    expect(await screen.findByText("Sangeet set")).toBeOnTheScreen();
    expect(screen.queryByText("Band")).toBeNull();
    expect(screen.queryByText("Generator")).toBeNull();
    await press(`acts-off-${SANGEET_ID}`);
    expect(await screen.findByText("Band")).toBeOnTheScreen();
    await press(`things-down-${SANGEET_ID}`);
    expect(await screen.findByText("Generator")).toBeOnTheScreen();
  });
});

describe("who may do what with them (note 40)", () => {
  it("shows a design lead both, and lets them change neither", async () => {
    await renderWithApi(page, productionApi(dayMe("CD")).fetch);
    await press(`act-${DJ.id}-open`);
    expect(await screen.findByText("Ravi rider")).toBeOnTheScreen();
    for (const testID of [
      `act-${DJ.id}-change`,
      `act-${DJ.id}-standing`,
      `act-${DJ.id}-fee`,
      `acts-of-${SANGEET_ID}-add`,
      `things-of-${SANGEET_ID}-add`,
    ]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("lets the hotel's lead change the stage and only read the acts", async () => {
    await renderWithApi(page, productionApi(dayMe("HL")).fetch);
    expect(await screen.findByTestId(`things-of-${SANGEET_ID}-add`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`acts-of-${SANGEET_ID}-add`)).toBeNull();
  });

  it("asks what an act is paid only for those who may know", async () => {
    const asked = (api: ReturnType<typeof productionApi>) =>
      api.sent.filter(({ path }) => path.endsWith("/artists/fees"));
    const lead = productionApi(dayMe("HL"));
    const view = await renderWithApi(page, lead.fetch);
    await screen.findByText("Sangeet set");
    expect(asked(lead)).toEqual([]);
    expect(screen.queryByTestId("production-fees")).toBeNull();
    await view.unmount();
    const api = productionApi(dayMe("VC"));
    await renderWithApi(page, api.fetch);
    // On its own panel, marked as the team's alone, and nowhere else on the page.
    const fees = within(await screen.findByTestId("production-fees"));
    expect(fees.getByText("₹85,000")).toBeOnTheScreen();
    expect(screen.getAllByText("₹85,000")).toHaveLength(1);
    await press(`act-${DJ.id}-open`);
    await press(`act-${DJ.id}-fee`);
    await type("act-fee", "90000");
    await press("act-fee-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${PRODUCTION}/artists/${DJ.id}/fee`,
      body: { fee: { minor: 9_000_000, currency: "INR" } },
    });
  });

  it("lets only a Super Admin take one away, once more is asked", async () => {
    const view = await renderWithApi(page, productionApi(dayMe("PM")).fetch);
    await press(`act-${DJ.id}-open`);
    expect(await screen.findByTestId(`act-${DJ.id}-change`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`act-${DJ.id}-remove`)).toBeNull();
    await view.unmount();
    const api = productionApi(dayMe("SA"));
    await renderWithApi(page, api.fetch);
    await press(`act-${DJ.id}-open`);
    await press(`act-${DJ.id}-remove`);
    expect(await screen.findByText("Take off Sangeet set?")).toBeOnTheScreen();
    await press("production-remove-confirm");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({ method: "DELETE" });
  });

  it("is nothing for finance, or while the wedding day is switched off", async () => {
    const said = "Artists and the stage aren’t part of your role";
    const off = { ...dayMe("SA"), features: ["weddings"] };
    await renderWithApi(page, productionApi(off).fetch);
    expect(await screen.findByText(said)).toBeOnTheScreen();
  });

  it("changes nothing once the wedding is closed", async () => {
    const closed = <WeddingProductionPage wedding={weddingFixture({ status: "closed" })} />;
    await renderWithApi(closed, productionApi(dayMe("SA")).fetch);
    expect(await screen.findByText("Sangeet set")).toBeOnTheScreen();
    expect(screen.queryByTestId(`acts-of-${SANGEET_ID}-add`)).toBeNull();
  });
});

describe("the page before there is anything on it", () => {
  it("sends a wedding without functions to add them", async () => {
    await renderWithApi(
      page,
      productionApi(dayMe("PM"), productionFixture({ functions: [] })).fetch,
    );
    expect(await screen.findByText("No functions yet")).toBeOnTheScreen();
  });

  it("asks again when it did not arrive, and keeps the sheet open on a refusal", async () => {
    const down = productionApi(dayMe("PM"), productionFixture(), {
      [PRODUCTION]: () => failure("internal", 500),
    });
    const view = await renderWithApi(page, down.fetch);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
    await view.unmount();
    const refused = productionApi(dayMe("PM"), productionFixture(), {
      [`${PRODUCTION}/artists`]: () => failure("conflict", 409, "There are 40 acts already"),
    });
    await renderWithApi(page, refused.fetch);
    await press(`acts-of-${SANGEET_ID}-add`);
    await type("act-performance", "One more");
    await press("act-save");
    expect(await screen.findByText("There are 40 acts already")).toBeOnTheScreen();
    expect(screen.getByTestId("act-sheet")).toBeOnTheScreen();
  });
});
