import { Text } from "react-native";

import { jsonResponse } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { renderPages } from "../../test/router";
import {
  guestsApi,
  guestsMe,
  HALDI_ID,
  HOUSEHOLDS,
  KAPOOR,
  KAPOOR_ID,
  NEW_HOUSEHOLD_ID,
  ok,
  OTHER_WEDDING_ID,
  TODAY,
  TWO_WEDDINGS,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "./guests.test-utils";
import { HouseholdFormScreen } from "./household-form-screen";

const PAGES = {
  "guests/index": () => <Text>The guests</Text>,
  "guests/new": () => <HouseholdFormScreen />,
  "guests/[projectId]/[householdId]/index": () => <Text>The household</Text>,
  "guests/[projectId]/[householdId]/edit": () => (
    <HouseholdFormScreen household={{ projectId: WEDDING_ID, householdId: KAPOOR_ID }} />
  ),
};

const open = (api: WeddingsApi, initialUrl = "/guests/new") =>
  renderPages(PAGES, { initialUrl, fetchImpl: api.fetch });
const edit = (api: WeddingsApi) => open(api, `/guests/${WEDDING_ID}/${KAPOOR_ID}/edit`);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (select: string, option: string) => {
  await press(select);
  await press(`${select}-option-${option}`);
};

beforeEach(() => setToday(TODAY));

describe("adding a household", () => {
  it("needs a side and one first name, takes its name from the people, and opens it", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    const app = await open(api);
    await press("household-save");
    expect((await screen.findAllByText(/Choose whose side they are on/)).length).toBeGreaterThan(0);
    expect(screen.getByText("Give their first name")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await choose("household-side", "bride");
    await type("person-0-firstName", "Ira");
    await type("person-0-lastName", "Bose");
    await type("person-0-phone", "+91 98765 43211");
    await press("household-add-person");
    // They mostly share a name.
    expect((await screen.findByTestId("person-1-lastName")).props.value).toBe("Bose");
    await type("person-1-firstName", "Dev");
    await press("household-add-person");
    await press("person-2-remove");
    await press(`household-ask-${HALDI_ID}`);
    await choose("household-tier", "Friends");
    await choose("household-allowance", "2");
    await press("household-whatsapp");
    await press("household-save");
    await waitFor(() =>
      expect(app.getPathname()).toBe(`/guests/${WEDDING_ID}/${NEW_HOUSEHOLD_ID}`),
    );
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: HOUSEHOLDS,
        body: expect.objectContaining({
          name: "Bose",
          side: "bride",
          tier: "Friends",
          language: "en",
          maxAdditionalGuests: 2,
          takesWhatsapp: true,
          invitedByContactId: null,
          guests: [
            expect.objectContaining({ firstName: "Ira", functionIds: [HALDI_ID] }),
            expect.objectContaining({
              firstName: "Dev",
              lastName: "Bose",
              functionIds: [HALDI_ID],
            }),
          ],
        }),
      }),
    ]);
  });

  it("puts the server's refusal at the person it is about", async () => {
    const refusal = {
      code: "validation_failed",
      message: "Check the household",
      details: [{ path: "guests.0.email", message: "Enter an email address." }],
    };
    const api = guestsApi(guestsMe(["RG"]), {
      [HOUSEHOLDS]: () => jsonResponse({ error: refusal }, 422),
    });
    await open(api);
    await choose("household-side", "both");
    await type("person-0-firstName", "Ira");
    await press("household-save");
    expect(await screen.findByText("Enter an email address.")).toBeOnTheScreen();
    expect(screen.getByTestId("person-0-firstName").props.value).toBe("Ira");
  });

  it("asks which wedding when there are several, and lets go of the other's functions", async () => {
    const path = `/projects-admin/weddings/${OTHER_WEDDING_ID}/households`;
    const api = guestsApi(guestsMe(["RG"]), {
      ...TWO_WEDDINGS,
      [path]: () => ok({}),
      [`${path}/options`]: () => ok({ tiers: [], invitedBy: [], functions: [] }),
    });
    await open(api);
    await press(`household-ask-${HALDI_ID}`);
    await choose("guests-wedding", OTHER_WEDDING_ID);
    await waitFor(() => expect(screen.queryByTestId(`household-ask-${HALDI_ID}`)).toBeNull());
    await choose("household-side", "groom");
    await type("person-0-firstName", "Ira");
    await press("household-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({ path, body: { guests: [{ functionIds: [] }] } });
  });

  it("is closed to Hospitality, who adds nobody, and says so", async () => {
    await open(guestsApi(guestsMe(["HL"])));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    expect(screen.queryByTestId("household-save")).toBeNull();
  });

  it("says when there is no wedding to add anyone to", async () => {
    const none = { "/projects-admin/weddings": () => ok({ items: [], nextCursor: null }) };
    await open(guestsApi(guestsMe(["RG"]), none));
    expect(await screen.findByTestId("household-no-wedding")).toBeOnTheScreen();
  });
});

describe("changing one", () => {
  it("opens as saved, without its people, and sends only what changed", async () => {
    const api = guestsApi(guestsMe(["HL"]));
    const app = await edit(api);
    expect((await screen.findByTestId("household-name")).props.value).toBe("Kapoor");
    expect(screen.queryByTestId("household-form-main")).toBeNull();
    await choose("household-language", "en");
    await press("household-save");
    await waitFor(() => expect(app.getPathname()).toBe(`/guests/${WEDDING_ID}/${KAPOOR_ID}`));
    expect(written(api)).toEqual([
      expect.objectContaining({ method: "PATCH", path: KAPOOR, body: { language: "en" } }),
    ]);
  });

  it("needs a name", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await edit(api);
    await type("household-name", " ");
    await press("household-save");
    expect((await screen.findAllByText(/Give the household a name/)).length).toBeGreaterThan(0);
    expect(written(api)).toEqual([]);
  });

  it("takes them off the list once asked twice; Hospitality has no such thing", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    const app = await edit(api);
    await press("household-remove-ask");
    expect(await screen.findByText("Take Kapoor off the list?")).toBeOnTheScreen();
    const buttons = screen.getAllByText("Take them off");
    await fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() => expect(app.getPathname()).toBe("/guests"));
    expect(written(api)).toEqual([expect.objectContaining({ method: "DELETE", path: KAPOOR })]);
    await screen.unmount();
    await edit(guestsApi(guestsMe(["HL"])));
    await screen.findByTestId("household-name");
    expect(screen.queryByTestId("household-remove")).toBeNull();
  });
});
