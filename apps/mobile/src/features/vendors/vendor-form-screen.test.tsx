import { Text } from "react-native";

import { setToday } from "../../test/clock";
import { jsonResponse } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { renderPages } from "../../test/router";
import { VendorFormScreen } from "./vendor-form-screen";
import {
  CATERING_ID,
  failure,
  FILM_ID,
  FRAMES,
  FRAMES_ID,
  NEW_VENDOR_ID,
  TODAY,
  VENDORS,
  vendorsApi,
  weddingsMe,
  written,
  type WeddingsApi,
} from "./vendors.test-utils";

const PAGES = {
  "vendors/index": () => <Text>The list</Text>,
  "vendors/new": () => <VendorFormScreen />,
  "vendors/[vendorId]/index": () => <Text>The vendor</Text>,
  "vendors/[vendorId]/edit": () => <VendorFormScreen vendorId={FRAMES_ID} />,
};

const open = (api: WeddingsApi, initialUrl = "/vendors/new") =>
  renderPages(PAGES, { initialUrl, fetchImpl: api.fetch });
const edit = (api: WeddingsApi) => open(api, `/vendors/${FRAMES_ID}/edit`);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);

beforeEach(() => setToday(TODAY));

async function chooseCatering() {
  await press("vendor-category");
  await press(`vendor-category-option-${CATERING_ID}`);
}

describe("adding a vendor", () => {
  it("needs a name and what they do, and opens the new one", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    const app = await open(api);
    await press("vendor-save");
    expect(await screen.findByText("Give their name")).toBeOnTheScreen();
    // Once in the empty picker, and once under it as what is missing.
    expect(screen.getAllByText("Choose what they do first")).toHaveLength(2);
    expect(written(api)).toEqual([]);
    await type("vendor-name", " Henna Corner ");
    await chooseCatering();
    await press("vendor-also-videography");
    await press("vendor-save");
    await waitFor(() => expect(app.getPathname()).toBe(`/vendors/${NEW_VENDOR_ID}`));
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: VENDORS,
        body: {
          name: "Henna Corner",
          status: "prospective",
          primaryCategoryId: CATERING_ID,
          otherCategoryIds: [FILM_ID],
          descriptionClient: null,
          website: null,
          instagramHandle: null,
          baseCity: null,
          serviceArea: null,
          gstin: null,
        },
      }),
    ]);
  });

  it("puts a name AMPM has already in that city under the name, and keeps what was typed", async () => {
    const taken = "There is a Henna Corner in Jaipur already";
    const api = vendorsApi(weddingsMe(["VC"]), {
      [VENDORS]: () => failure("conflict", 409, taken),
    });
    await open(api);
    await type("vendor-name", "Henna Corner");
    await chooseCatering();
    await press("vendor-save");
    expect((await screen.findAllByText(new RegExp(taken))).length).toBeGreaterThan(0);
    expect(screen.getByTestId("vendor-name").props.value).toBe("Henna Corner");
  });

  it("puts any other refusal under its field", async () => {
    const refusal = {
      code: "validation_failed",
      message: "Check the vendor",
      details: [{ path: "primaryCategoryId", message: "This kind of work is retired" }],
    };
    const api = vendorsApi(weddingsMe(["VC"]), {
      [VENDORS]: () => jsonResponse({ error: refusal }, 422),
    });
    await open(api);
    await type("vendor-name", "Henna Corner");
    await chooseCatering();
    await press("vendor-save");
    expect(await screen.findByText("This kind of work is retired")).toBeOnTheScreen();
  });

  it("is closed to who only reads vendors", async () => {
    await open(vendorsApi(weddingsMe(["PM"])));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-save")).toBeNull();
  });
});

describe("changing one", () => {
  it("opens as saved and sends only what changed", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    const app = await edit(api);
    expect((await screen.findByTestId("vendor-name")).props.value).toBe("Monsoon Frames");
    // The retired kind of work is offered to nobody who had not got it.
    expect(screen.queryByTestId("vendor-also-fireworks")).toBeNull();
    await type("vendor-city", "Jaipur");
    await press("vendor-save");
    await waitFor(() => expect(app.getPathname()).toBe(`/vendors/${FRAMES_ID}`));
    expect(written(api)).toEqual([
      expect.objectContaining({ method: "PATCH", path: FRAMES, body: { baseCity: "Jaipur" } }),
    ]);
  });

  it("refuses a web address that is not https", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await edit(api);
    await type("vendor-website", "http://monsoonframes.example");
    await press("vendor-save");
    expect(
      await screen.findByText(/^Enter a web address that starts with https/),
    ).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("takes them off the list once asked twice", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    const app = await edit(api);
    await press("vendor-remove-ask");
    expect(await screen.findByText("Take Monsoon Frames off the list?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    const buttons = screen.getAllByText("Take them off");
    await fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() => expect(app.getPathname()).toBe("/vendors"));
    expect(written(api)).toEqual([expect.objectContaining({ method: "DELETE", path: FRAMES })]);
  });

  it("is closed to who only reads them", async () => {
    await edit(vendorsApi(weddingsMe(["SM"])));
    expect(await screen.findByTestId("vendor-not-editable")).toBeOnTheScreen();
  });
});
