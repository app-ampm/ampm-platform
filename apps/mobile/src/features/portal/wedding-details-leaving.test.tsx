import { fireEvent, screen, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";

import Wedding from "@/app/portal/wedding/details";

import { renderPages } from "../../test/router";
import { jsonResponse, ME_LOCKED, portalApi, WEDDING } from "./portal.fixtures";

const DETAILS = "GET /crm/portal/wedding";
const answers = portalApi(ME_LOCKED, { [DETAILS]: () => jsonResponse({ data: WEDDING }) });
/** Keeps what is saved, as the API does: it answers a save with the details as they now stand. */
const api: typeof fetch = async (input, init) =>
  init?.method === "PUT"
    ? jsonResponse({ data: { ...WEDDING, ...(JSON.parse(String(init.body)) as object) } })
    : answers(input, init);

const open = (fetchImpl = api) =>
  renderPages(
    { "portal/wedding/details": Wedding, "portal/wedding/index": () => <Text>The wedding</Text> },
    { initialUrl: "/portal/wedding/details", fetchImpl },
  );
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("WeddingDetailsScreen: leaving", () => {
  it("asks before a change is lost, and goes on without asking once it is saved", async () => {
    const app = await open();
    await fireEvent.changeText(await screen.findByTestId("wedding-bride"), "Anaya");
    await press("Back");
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await press("Stay here");
    expect(screen.getByTestId("wedding-bride")).toHaveDisplayValue("Anaya");
    await press("Save");
    await waitFor(() => expect(app.getPathname()).toBe("/portal/wedding"));
    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("says so, as an alert, when the save did not go through, and keeps what was typed", async () => {
    const refuses: typeof fetch = async (input, init) =>
      init?.method === "PUT"
        ? jsonResponse({ error: { code: "internal", message: "Something went wrong" } }, 500)
        : answers(input, init);
    const app = await open(refuses);
    await fireEvent.changeText(await screen.findByTestId("wedding-bride"), "Anaya");
    await press("Save");
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t save it. Try again.");
    expect(app.getPathname()).toBe("/portal/wedding/details");
    expect(screen.getByTestId("wedding-bride")).toHaveDisplayValue("Anaya");
  });

  it("goes straight back while nothing has changed", async () => {
    const app = await open();
    await screen.findByTestId("wedding-bride");
    await press("Back");
    expect(app.getPathname()).toBe("/portal/wedding");
  });
});
