import { fireEvent, screen, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";

import Ask from "@/app/portal/requests/new";

import { renderPages } from "../../test/router";
import { ENQUIRY, ENQUIRY_ID, fakeApi, HOTEL, HOTEL_ID, ok, page } from "./consultancy.fixtures";

const api = fakeApi({
  [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
  "GET /hotels/saved": ok(page([])),
  "GET /consultancy/assistance-services": ok({ items: [] }),
  // The last enquiry fills the page in, which is no change of theirs.
  "GET /consultancy/enquiries": ok(page([ENQUIRY])),
  "POST /consultancy/assistance-requests": ok({
    kind: "enquiries",
    items: [{ enquiry: ENQUIRY, existing: false }],
  }),
});

const open = () =>
  renderPages(
    {
      "portal/requests/new": Ask,
      "portal/requests/[id]": () => <Text>The enquiry</Text>,
      "hotels/[id]": () => <Text>The hotel</Text>,
    },
    { initialUrl: `/portal/requests/new?hotelId=${HOTEL_ID}`, fetchImpl: api },
  );
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const filledIn = () =>
  waitFor(() => expect(screen.getByTestId("request-guests")).toHaveDisplayValue("300"));

describe("AssistanceRequestScreen: leaving", () => {
  it("asks before a request is lost, and goes on without asking once it is sent", async () => {
    const app = await open();
    await filledIn();
    await fireEvent.changeText(screen.getByTestId("request-question"), "Is the lawn free?");
    await press(HOTEL.name);
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await press("Stay here");
    expect(screen.getByTestId("request-question")).toHaveDisplayValue("Is the lawn free?");
    await fireEvent.press(screen.getByTestId("request-send"));
    await waitFor(() => expect(app.getPathname()).toBe(`/portal/requests/${ENQUIRY_ID}`));
    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("goes straight back from a page that is only filled in from what AMPM knows", async () => {
    const app = await open();
    await filledIn();
    await press(HOTEL.name);
    expect(app.getPathname()).toBe(`/hotels/${HOTEL_ID}`);
  });
});
