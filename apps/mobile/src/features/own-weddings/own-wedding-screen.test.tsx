import type { ClientWeddingDetail, ClientWeddingView } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { failure, renderWithApi } from "../../test/api";
import {
  jsonResponse,
  ME_LOCKED,
  ME_SUBSCRIBER,
  portalApi,
  type Handler,
} from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import { onWedding, OWN_WEDDING, OWN_WEDDING_DETAIL } from "./own-weddings.fixtures";

/* What is settled of the family's wedding, the second page of its tab (CP-21, D-315). */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);

const SECOND: ClientWeddingView = {
  ...OWN_WEDDING,
  id: "018f0000-0000-7000-8000-0000000e0002",
  name: "Meera & Dev",
};
const data = (value: unknown) => () => jsonResponse({ data: value });
const path = (id: string) => `GET /projects/weddings/${id}`;

function show(
  detail: Partial<ClientWeddingDetail> = {},
  {
    weddings = [{ ...OWN_WEDDING }],
    weddingId,
    extra = {},
  }: {
    readonly weddings?: readonly ClientWeddingView[];
    readonly weddingId?: string;
    readonly extra?: Readonly<Record<string, Handler>>;
  } = {},
) {
  const api = portalApi(onWedding(ME_SUBSCRIBER), {
    "GET /projects/weddings": data({ items: weddings }),
    [path(OWN_WEDDING.id)]: data({ ...OWN_WEDDING_DETAIL, ...detail }),
    ...extra,
  });
  return renderWithApi(<WeddingScreen weddingId={weddingId} section="about" />, api);
}

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("the family's own wedding (CP-21)", () => {
  it("says when, where and for how many, and what is only a guess", async () => {
    await show({ datesTentative: true });
    expect(await screen.findByRole("header", { name: "The wedding" })).toBeOnTheScreen();
    expect(await screen.findByText("Not fixed yet, they may still move")).toBeOnTheScreen();
    expect(screen.getByText("250 guests")).toBeOnTheScreen();
    expect(screen.getByText("An estimate for now")).toBeOnTheScreen();
    expect(screen.getByText("AMPM-2027-014")).toBeOnTheScreen();
  });

  it("opens a hotel from its place, and leaves a venue outside it as an address", async () => {
    await show();
    const hotel = await screen.findByTestId(
      `own-wedding-hotel-${OWN_WEDDING_DETAIL.hotels[0]?.id}`,
    );
    expect(screen.getByText("Main hotel, Udaipur")).toBeOnTheScreen();
    expect(screen.getByText("Old City, Udaipur")).toBeOnTheScreen();
    await fireEvent.press(hotel);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: OWN_WEDDING_DETAIL.hotels[0]?.id },
    });
  });

  it("names the family and AMPM's people, with what each does", async () => {
    await show();
    expect(await screen.findByText("Runs your wedding")).toBeOnTheScreen();
    expect(screen.getByText("On your wedding’s team")).toBeOnTheScreen();
    expect(screen.getByText("You")).toBeOnTheScreen();
    expect(screen.getByText("Invited")).toBeOnTheScreen();
    expect(screen.getByText("Mother of the bride")).toBeOnTheScreen();
    expect(screen.getByText(/^Two of you sign in here, one for each side/)).toBeOnTheScreen();
  });

  it("writes to AMPM about this wedding", async () => {
    await show();
    await fireEvent.press(await screen.findByText("Something changed? Tell AMPM"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/chat/new",
      params: { projectId: OWN_WEDDING.id },
    });
  });

  it("says what is not settled yet", async () => {
    await show({ hotels: [], venues: [], team: [], guestEstimate: null, destination: null });
    expect(await screen.findByText("The hotel shows here once it’s settled.")).toBeOnTheScreen();
    expect(screen.getByText("Not chosen yet")).toBeOnTheScreen();
    expect(screen.getByText("Not known yet")).toBeOnTheScreen();
    expect(screen.getByText(/Whoever runs your wedding shows here/)).toBeOnTheScreen();
  });

  it("says first that it is on hold", async () => {
    const held = { status: "on_hold" as const, holdMessage: "Back after the holidays." };
    await show(held, { weddings: [{ ...OWN_WEDDING, ...held }] });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
  });

  it("opens the one the address names, and changes the address for another", async () => {
    await show(
      {},
      {
        weddings: [OWN_WEDDING, SECOND],
        weddingId: SECOND.id,
        extra: { [path(SECOND.id)]: data({ ...OWN_WEDDING_DETAIL, ...SECOND, code: "AMPM-2" }) },
      },
    );
    expect(await screen.findByText("AMPM-2")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`wedding-choice-${OWN_WEDDING.id}`));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/portal/wedding/about",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it("says a wedding that is not theirs isn't here, with the way home", async () => {
    await show({}, { weddingId: SECOND.id });
    expect(await screen.findByText("This wedding isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Go to your home" }));
    expect(mockPush).toHaveBeenCalledWith("/portal");
  });

  it("offers another try when it cannot be read", async () => {
    let isDown = true;
    await show(
      {},
      {
        extra: {
          [path(OWN_WEDDING.id)]: () =>
            isDown ? failure("internal", 500) : jsonResponse({ data: OWN_WEDDING_DETAIL }),
        },
      },
    );
    const again = await screen.findByRole("button", { name: "Try again" });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByText("AMPM-2027-014")).toBeOnTheScreen();
  });

  it("never shows the locked page for want of an answer, and does to a client on none", async () => {
    const api = portalApi(onWedding(ME_SUBSCRIBER), {
      "GET /projects/weddings": () => failure("internal", 500),
    });
    await renderWithApi(<WeddingScreen />, api);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.queryByText("This opens when AMPM plans your wedding")).toBeNull();
    await renderWithApi(<WeddingScreen />, portalApi(ME_LOCKED));
    await waitFor(() =>
      expect(screen.getByText("This opens when AMPM plans your wedding")).toBeOnTheScreen(),
    );
  });
});
