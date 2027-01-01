import { Linking } from "react-native";

import { failure } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { priyasMe, renderWithApi, weddingsApi, written } from "../weddings/weddings.test-utils";
import { calendarRoutes, NEW_LINK, NOVEMBER } from "./calendar.test-utils";
import { PhoneLinkSheet } from "./phone-link-sheet";

const URL = `http://api.test${NEW_LINK.path}`;
const LINK = "/projects-admin/calendar/link";
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

async function open(madeAt: string | null = null, routes = calendarRoutes(NOVEMBER, madeAt)) {
  const api = weddingsApi(priyasMe(), routes);
  const onClose = jest.fn();
  await renderWithApi(<PhoneLinkSheet open onClose={onClose} />, api.fetch);
  return { api, onClose };
}

afterEach(() => jest.restoreAllMocks());

describe("the calendar on one's own phone (D-341)", () => {
  it("says what the link gives away before it is made, and shows it once", async () => {
    const { api } = await open();
    expect(await screen.findByText(/titles, days and times only/)).toBeOnTheScreen();
    await press("calendar-link-make");
    expect(await screen.findByText("You see this link only now")).toBeOnTheScreen();
    expect(screen.getByTestId("calendar-link-url")).toHaveTextContent(URL);
    expect(written(api).map(({ method, path }) => [method, path])).toEqual([["POST", LINK]]);
  });

  it("opens it in the phone's calendar, which keeps it up to date", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await open();
    await press("calendar-link-make");
    await press("calendar-link-open");
    expect(openURL).toHaveBeenCalledWith(URL.replace("http:", "webcal:"));
  });

  it("says so where no calendar takes it", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    await open();
    await press("calendar-link-make");
    await press("calendar-link-open");
    expect(
      await screen.findByText("This device can’t open it. Copy the link instead."),
    ).toBeOnTheScreen();
  });

  it("never shows one made before: it can be ended or replaced", async () => {
    const { api, onClose } = await open("2026-11-01T06:30:00.000Z");
    expect(await screen.findByTestId("calendar-link-standing")).toHaveTextContent(
      /You made your link on 1 November 2026/,
    );
    expect(screen.queryByTestId("calendar-link-url")).toBeNull();
    await press("calendar-link-end");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await screen.findByText("Your link is ended")).toBeOnTheScreen();
    expect(written(api).map(({ method }) => method)).toEqual(["DELETE"]);
  });

  it("says when it cannot tell whether there is one", async () => {
    await open(null, { [LINK]: () => failure("internal", 500) });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    expect(screen.queryByTestId("calendar-link-make")).toBeNull();
  });
});
