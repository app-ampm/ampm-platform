import { WEDDING_REFUSALS } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { AssistanceRequestScreen } from "./assistance-request-screen";
import {
  ENQUIRY,
  fail,
  fakeApi,
  HOTEL,
  HOTEL_ID,
  ok,
  page,
  type FakeResponse,
} from "./consultancy.fixtures";

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() }),
}));

const SEND = "POST /consultancy/assistance-requests";

const askApi = (overrides: Record<string, FakeResponse> = {}): typeof fetch =>
  fakeApi({
    [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
    "GET /hotels/saved": ok(page([])),
    "GET /consultancy/assistance-services": ok({ items: [] }),
    // The last enquiry fills the page in, so it is ready to send.
    "GET /consultancy/enquiries": ok(page([ENQUIRY])),
    ...overrides,
  });

const send = () => screen.getByTestId("request-send");

/** The page for one hotel, with 150 guests entered, sent. */
async function askAndSend(fetchImpl: typeof fetch): Promise<void> {
  const start = { target: { kind: "hotels", hotelIds: [HOTEL_ID] } } as const;
  await renderWithApi(<AssistanceRequestScreen start={start} />, fetchImpl);
  await waitFor(() => expect(screen.getByTestId("request-guests")).toHaveDisplayValue("300"));
  await fireEvent.changeText(screen.getByTestId("request-guests"), "150");
  await fireEvent.press(send());
}

/** Closes the pop-up, whose timer would outlive the test. */
async function dismissToast(): Promise<void> {
  await fireEvent.press(await screen.findByRole("button", { name: uiCopy.dismiss }));
}

describe("AssistanceRequestScreen: saved hotels that don't load", () => {
  it("says so, and not that there are none to choose", async () => {
    const api = askApi({ "GET /hotels/saved": fail(500, "internal", "Something went wrong") });
    await renderWithApi(
      <AssistanceRequestScreen start={{ target: { kind: "hotels", hotelIds: [] } }} />,
      api,
    );
    expect(await screen.findByText("We couldn’t load your saved hotels.")).toBeOnTheScreen();
    expect(screen.queryByText(/Save some hotels/)).toBeNull();
  });
});

describe("AssistanceRequestScreen: a request that could not be sent", () => {
  it("keeps what was entered", async () => {
    const refusal = "This hotel has your enquiry already.";
    await askAndSend(askApi({ [SEND]: fail(409, "conflict", refusal) }));
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId("request-guests")).toHaveDisplayValue("150");
    expect(send()).toBeEnabled();
    await dismissToast();
  });

  it("does not ask for another try when AMPM refused it, such as on a wedding on hold", async () => {
    await askAndSend(askApi({ [SEND]: fail(409, "conflict", WEDDING_REFUSALS.onHold) }));
    expect(await screen.findByText(WEDDING_REFUSALS.onHold)).toBeOnTheScreen();
    expect(screen.getByText("We couldn’t send your enquiry")).toBeOnTheScreen();
    expect(screen.queryByText(/Try again/)).toBeNull();
    await dismissToast();
  });

  it("says it was not sent when there is no signal", async () => {
    const api = askApi();
    await askAndSend((input, init) =>
      init?.method === "POST" ? Promise.reject(new Error("no network")) : api(input, init),
    );
    expect(await screen.findByText(/hasn’t been sent/)).toBeOnTheScreen();
    await dismissToast();
  });
});
