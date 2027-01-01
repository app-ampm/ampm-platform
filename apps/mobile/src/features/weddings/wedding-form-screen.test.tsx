import { Text } from "react-native";

import { jsonResponse } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderPages } from "../../test/router";
import NewWeddingRoute from "../../app/weddings/new";
import { WeddingFormScreen } from "./wedding-form-screen";
import {
  AGREEMENT_ID,
  CLIENT_ID,
  ENQUIRY_ID,
  failure,
  NEW_WEDDING_ID,
  ok,
  PRIYA_ID,
  priyasMe,
  SAVED_ID,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
  type WeddingsApi,
} from "./weddings.test-utils";

const LIST = "/projects-admin/weddings";
const WEDDING = `${LIST}/${WEDDING_ID}`;
const PAGES = {
  "weddings/index": () => <Text>The list</Text>,
  "weddings/new": NewWeddingRoute,
  "weddings/[projectId]/index": () => <Text>The wedding</Text>,
  "weddings/[projectId]/edit": () => <WeddingFormScreen projectId={WEDDING_ID} />,
};

const open = (api: WeddingsApi, initialUrl = "/weddings/new") =>
  renderPages(PAGES, { initialUrl, fetchImpl: api.fetch });
const edit = (api: WeddingsApi) => open(api, `/weddings/${WEDDING_ID}/edit`);
const save = () => fireEvent.press(screen.getByTestId("wedding-save"));
const valueOf = (testID: string): unknown => screen.getByTestId(testID).props.value;

async function chooseClient() {
  await fireEvent.changeText(await screen.findByTestId("wedding-client-search"), "sharma");
  await fireEvent.press(await screen.findByTestId(`wedding-client-${CLIENT_ID}`));
  await screen.findByTestId(`wedding-takes-${SAVED_ID}`);
}

async function chooseLead() {
  await fireEvent.press(screen.getByTestId("wedding-lead"));
  await fireEvent.press(await screen.findByTestId(`wedding-lead-option-${PRIYA_ID}`));
}

beforeEach(() => setToday(TODAY));

describe("making a wedding", () => {
  it("takes the client's name, dates and records, then opens the new wedding", async () => {
    const api = weddingsApi(weddingsMe(["SA"]));
    const app = await open(api);
    await chooseClient();
    expect(valueOf("wedding-name")).toBe("The Sharma wedding");
    expect(valueOf("wedding-date-from")).toBe("12 February 2027");
    expect(valueOf("wedding-date-to")).toBe("14 February 2027");
    await chooseLead();
    await save();
    await waitFor(() => expect(app.getPathname()).toBe(`/weddings/${NEW_WEDDING_ID}`));
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: LIST,
        body: {
          accountId: CLIENT_ID,
          name: "The Sharma wedding",
          dateFrom: "2027-02-12",
          dateTo: "2027-02-14",
          datesTentative: true,
          projectLeadUserId: PRIYA_ID,
          destinationId: null,
          primaryHotelId: null,
          guestEstimate: null,
          // The only agreement they have said yes to: nobody has to say it twice (D-344).
          primaryServiceAgreementId: AGREEMENT_ID,
        },
      }),
    ]);
  });

  it("starts with the client it was opened from, and leaving it then loses nothing (D-344)", async () => {
    const api = weddingsApi(weddingsMe(["SA"]));
    const app = await open(api, `/weddings/new?client=${CLIENT_ID}`);
    await screen.findByTestId(`wedding-takes-${SAVED_ID}`);
    expect(valueOf("wedding-name")).toBe("The Sharma wedding");
    expect(valueOf("wedding-date-from")).toBe("12 February 2027");
    await fireEvent.press(screen.getByLabelText("Back to weddings"));
    await waitFor(() => expect(app.getPathname()).toBe("/weddings"));
    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("makes one for the client it was opened from", async () => {
    const api = weddingsApi(weddingsMe(["SA"]));
    await open(api, `/weddings/new?client=${CLIENT_ID}`);
    await screen.findByTestId(`wedding-takes-${SAVED_ID}`);
    await chooseLead();
    await save();
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ accountId: CLIENT_ID });
  });

  it("leaves behind what is unticked", async () => {
    const api = weddingsApi(weddingsMe(["SA"]));
    await open(api);
    await chooseClient();
    await fireEvent.press(screen.getByTestId(`wedding-takes-${SAVED_ID}`));
    await chooseLead();
    await save();
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({
      link: { savedHotelIds: [], enquiryIds: [ENQUIRY_ID], serviceAgreementIds: [AGREEMENT_ID] },
    });
  });

  it("puts a Project Manager down to run the one they make", async () => {
    const api = weddingsApi(priyasMe());
    await open(api);
    await chooseClient();
    await save();
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ projectLeadUserId: PRIYA_ID });
  });

  it("says what is missing under each field and sends nothing", async () => {
    const api = weddingsApi(weddingsMe(["SA"]));
    await open(api);
    await screen.findByTestId("wedding-client-search");
    await save();
    expect(await screen.findByText("Choose the client")).toBeOnTheScreen();
    expect(screen.getByText("Give the wedding a name")).toBeOnTheScreen();
    expect(screen.getByText("Enter the first day")).toBeOnTheScreen();
    expect(screen.getByText("Choose who runs it")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("wedding-name"), "Ananya & Kabir");
    expect(screen.queryByText("Give the wedding a name")).toBeNull();
    expect(written(api)).toEqual([]);
  });

  it("shows the server's refusal under its field and keeps what was typed", async () => {
    const refusal = {
      code: "validation_failed",
      message: "Check the wedding",
      details: [{ path: "link.savedHotelIds", message: "One of these is on another wedding" }],
    };
    const api = weddingsApi(weddingsMe(["SA"]), {
      [LIST]: () => jsonResponse({ error: refusal }, 422),
    });
    const app = await open(api);
    await chooseClient();
    await chooseLead();
    await save();
    expect(await screen.findByText("One of these is on another wedding")).toBeOnTheScreen();
    expect(app.getPathname()).toBe("/weddings/new");
    expect(valueOf("wedding-name")).toBe("The Sharma wedding");
  });

  it("asks before it is left with something not saved", async () => {
    await open(weddingsApi(weddingsMe(["SA"])));
    await chooseClient();
    await fireEvent.press(screen.getByRole("button", { name: "Back to weddings" }));
    expect(await screen.findByText("Leave without saving?")).toBeOnTheScreen();
  });

  it("is not open to a role that makes no weddings, nor to anyone while they are off", async () => {
    await open(weddingsApi(weddingsMe(["HT"])));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    await screen.unmount();
    await open(weddingsApi(weddingsMe(["SA"], { features: [] })));
    expect(await screen.findByText("Weddings aren’t open yet")).toBeOnTheScreen();
  });
});

describe("changing a wedding", () => {
  const saved = { [WEDDING]: () => ok(weddingFixture({ internalNotes: "Lake side" })) };

  it("sends only what changed, then goes back to the wedding", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), saved);
    const app = await edit(api);
    await fireEvent.changeText(await screen.findByTestId("wedding-guests"), "400");
    await fireEvent.press(screen.getByTestId("wedding-guests-confirmed"));
    await save();
    await waitFor(() => expect(app.getPathname()).toBe(`/weddings/${WEDDING_ID}`));
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PATCH",
        path: WEDDING,
        body: { guestEstimate: 400, guestEstimateConfirmed: true },
      }),
    ]);
  });

  it("sends nothing when nothing changed", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), saved);
    const app = await edit(api);
    await screen.findByTestId("wedding-guests");
    await save();
    await waitFor(() => expect(app.getPathname()).toBe(`/weddings/${WEDDING_ID}`));
    expect(written(api)).toEqual([]);
  });

  it("keeps the client, whose records came along when it was made", async () => {
    await edit(weddingsApi(weddingsMe(["SA"]), saved));
    const client = await screen.findByTestId("wedding-client-chosen");
    expect(within(client).getByText("The Sharma wedding")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-client-change")).toBeNull();
    expect(valueOf("wedding-notes-input")).toBe("Lake side");
  });

  it("shows no notes to someone the server sent none", async () => {
    const { internalNotes: _hidden, ...wedding } = weddingFixture();
    await edit(weddingsApi(priyasMe(), { [WEDDING]: () => ok(wedding) }));
    await screen.findByTestId("wedding-guests");
    expect(screen.queryByTestId("wedding-notes-input")).toBeNull();
  });

  it("opens no form for a finished wedding, nor for one that is not theirs to change", async () => {
    await edit(
      weddingsApi(weddingsMe(["SA"]), {
        [WEDDING]: () => ok(weddingFixture({ status: "closed" })),
      }),
    );
    expect(await screen.findByText("This wedding is finished")).toBeOnTheScreen();
    await screen.unmount();
    await edit(weddingsApi(weddingsMe(["SM"])));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
  });

  it("says when there is no such wedding", async () => {
    await edit(weddingsApi(weddingsMe(["SA"]), { [WEDDING]: () => failure("not_found", 404) }));
    expect(await screen.findByText("This wedding isn’t here")).toBeOnTheScreen();
  });
});
