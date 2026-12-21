import { Text } from "react-native";

import { uiCopy } from "@ampm/ui";

import { getAccessToken, setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { fireEvent, screen } from "../../test/render";
import {
  ME_LOCKED,
  ME_SUBSCRIBER,
  apiFetch,
  failure,
  pending,
  portalApi,
  renderPortal,
} from "./portal.fixtures";

// The screen navigates with the router (search, the shortlist, requests, sign-in); a stub records it.
const mockPush = jest.fn();
const mockReplace = jest.fn();
// The shared Link renders Expo Router's: the stub presses it through to `push` (portal.test-router).
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("PortalScreen while /me loads or fails", () => {
  it("shows the loading skeleton while /me is pending", async () => {
    await renderPortal(apiFetch({ "GET /me": pending }));
    expect(screen.getByTestId("portal-loading")).toBeOnTheScreen();
  });

  it("asks a signed-out client to sign in, and goes to sign-in", async () => {
    await renderPortal(apiFetch({ "GET /me": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to view your plan")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows the offline state on a network failure", async () => {
    await renderPortal(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("shows the generic error state on a server error, and keeps sign-out in reach", async () => {
    setAccessToken("signed-in-token");
    await renderPortal(apiFetch({ "GET /me": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(getAccessToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("floats the tab bar the route gives it, in every state", async () => {
    await renderPortal(apiFetch({ "GET /me": pending }), <Text>Tab bar</Text>);
    expect(screen.getByText("Tab bar")).toBeOnTheScreen();
  });
});

describe("PortalScreen subscriber home (CP-01)", () => {
  it("greets the subscriber by first name and asks where it will happen", async () => {
    await renderPortal(portalApi(ME_SUBSCRIBER));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(screen.getByText("Hello, Ananya")).toBeOnTheScreen();
    // A phone-sized window: the header carries the client's avatar, which opens their account.
    expect(screen.getByRole("button", { name: "Your account" })).toBeOnTheScreen();
    // The activation page and its payment are gone once discovery is active.
    expect(screen.queryByTestId("activation-steps")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Pay / })).toBeNull();
  });

  it("opens the search, the dates and the enquiries", async () => {
    await renderPortal(portalApi(ME_SUBSCRIBER));
    await fireEvent.press(await screen.findByRole("button", { name: "Show hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/hotels", params: {} });
    await fireEvent.press(await screen.findByRole("button", { name: "Dates: 12–14 Feb 2027" }));
    expect(mockPush).toHaveBeenLastCalledWith("/portal/wedding/details");
    await fireEvent.press(screen.getByTestId("enquiries-link"));
    expect(mockPush).toHaveBeenLastCalledWith("/portal/requests");
  });

  it("keeps the enquiries for clients entitled to hotel assistance", async () => {
    const withoutAssistance = {
      ...ME_SUBSCRIBER,
      entitlements: { ...ME_SUBSCRIBER.entitlements, modules: ["hotel_discovery" as const] },
    };
    await renderPortal(portalApi(withoutAssistance));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiries-link")).toBeNull();
    // Sign-out lives on the account (More) screen.
    expect(screen.queryByText("Sign out")).toBeNull();
  });

  it("does not load the plan catalogue once discovery is active", async () => {
    const plans = jest.fn(() => failure("internal", 500));
    await renderPortal(portalApi(ME_SUBSCRIBER, { "GET /crm/plans": plans }));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(plans).not.toHaveBeenCalled();
  });
});

describe("PortalScreen for a client still locked out", () => {
  it("shows the activation page, not the subscriber home", async () => {
    await renderPortal(portalApi(ME_LOCKED));
    expect(await screen.findByTestId("activation-steps")).toBeOnTheScreen();
    expect(screen.queryByText("Where will it happen?")).toBeNull();
  });
});
