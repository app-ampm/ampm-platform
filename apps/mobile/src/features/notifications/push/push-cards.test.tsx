import type { PushDeviceState } from "@ampm/core";

import { PUSH_PHONE } from "@/lib/push/push-phone";
import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, routedFetch, type Route } from "../../../test/api";
import { fireEvent, screen, waitFor } from "../../../test/render";
import { ME_SUBSCRIBER } from "../../portal/portal.fixtures";
import { PushOfferCard } from "./push-offer-card";
import { PushPhoneCard } from "./push-phone-card";

jest.mock("@/lib/push/push-phone", () => ({
  PUSH_PHONE: {
    isSupported: true,
    permission: jest.fn(),
    ask: jest.fn(),
    registration: jest.fn(),
    forget: jest.fn(),
    readChoice: jest.fn(),
    keepChoice: jest.fn(),
  },
}));

const phone = jest.mocked(PUSH_PHONE);
const USER = ME_SUBSCRIBER.principal.userId;
const REGISTRATION = { token: "ExponentPushToken[abc]", platform: "ios" } as const;

/** A phone that remembers the choice, and an API that remembers the registration. */
function setUp(options: { available?: boolean; registered?: boolean; onPut?: Route } = {}) {
  const methods: string[] = [];
  let state: PushDeviceState = {
    available: options.available ?? true,
    registered: options.registered ?? false,
  };
  const device: Route = (init) => {
    const method = init?.method ?? "GET";
    if (method !== "GET") methods.push(method);
    if (method === "PUT" && options.onPut) return options.onPut(init);
    if (method === "PUT") state = { ...state, registered: true };
    if (method === "DELETE") state = { ...state, registered: false };
    return ok(state);
  };
  const api = routedFetch({ "/me": () => ok(ME_SUBSCRIBER), "/me/push-device": device });
  return { api, methods };
}

function phoneSays(permission: "granted" | "askable" | "blocked", choice: "on" | "off" | null) {
  let kept = choice;
  phone.permission.mockResolvedValue(permission);
  phone.ask.mockResolvedValue("granted");
  phone.registration.mockResolvedValue(REGISTRATION);
  phone.forget.mockResolvedValue(undefined);
  phone.readChoice.mockImplementation(async () => kept);
  phone.keepChoice.mockImplementation(async (_userId, next) => {
    kept = next;
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  setAccessToken("signed-in-token");
});

describe("PushOfferCard", () => {
  it("explains first and asks the phone only after Turn on, then registers it", async () => {
    phoneSays("askable", null);
    const { api, methods } = setUp();
    await renderWithApi(<PushOfferCard />, api);
    expect(await screen.findByText("Know when AMPM replies")).toBeOnTheScreen();
    expect(phone.ask).not.toHaveBeenCalled();
    phone.permission.mockResolvedValue("granted");
    await fireEvent.press(screen.getByTestId("push-turn-on"));
    await waitFor(() => expect(screen.queryByTestId("push-offer")).toBeNull());
    expect(methods).toEqual(["PUT"]);
    expect(phone.keepChoice).toHaveBeenCalledWith(USER, "on");
    expect(screen.getByText("Notifications are on for this phone")).toBeOnTheScreen();
  });

  it("goes away at Not now without spending the phone's prompt", async () => {
    phoneSays("askable", null);
    const { api, methods } = setUp();
    await renderWithApi(<PushOfferCard />, api);
    await fireEvent.press(await screen.findByTestId("push-not-now"));
    await waitFor(() => expect(screen.queryByTestId("push-offer")).toBeNull());
    expect(phone.ask).not.toHaveBeenCalled();
    expect(phone.keepChoice).toHaveBeenCalledWith(USER, "off");
    expect(methods).toEqual([]);
  });

  it("registers nothing when the phone's prompt is refused", async () => {
    phoneSays("askable", null);
    phone.ask.mockResolvedValue("blocked");
    const { api, methods } = setUp();
    await renderWithApi(<PushOfferCard />, api);
    await fireEvent.press(await screen.findByTestId("push-turn-on"));
    expect(
      await screen.findByText("Your phone is not allowing AMPM's notifications"),
    ).toBeOnTheScreen();
    expect(methods).toEqual([]);
  });

  it("stays, and says so, when AMPM could not be told", async () => {
    phoneSays("askable", null);
    const { api } = setUp({ onPut: () => failure("internal", 500) });
    await renderWithApi(<PushOfferCard />, api);
    await fireEvent.press(await screen.findByTestId("push-turn-on"));
    expect(
      await screen.findByText(
        "Could not change notifications. Check your connection and try again.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("push-offer")).toBeOnTheScreen();
    expect(phone.keepChoice).not.toHaveBeenCalled();
  });

  it("never shows while AMPM's pushes are off", async () => {
    phoneSays("askable", null);
    const { api } = setUp({ available: false });
    const client = await renderWithApi(<PushOfferCard />, api);
    await waitFor(() =>
      expect(client.getQueryData(["me", "push-device"])).toMatchObject({ available: false }),
    );
    expect(screen.queryByTestId("push-offer")).toBeNull();
    expect(phone.permission).not.toHaveBeenCalled();
  });
});

describe("PushPhoneCard", () => {
  it("turns this phone off: AMPM forgets it, and so does the phone", async () => {
    phoneSays("granted", "on");
    const { api, methods } = setUp({ registered: true });
    await renderWithApi(<PushPhoneCard />, api);
    await fireEvent.press(await screen.findByTestId("push-turn-off"));
    expect(await screen.findByTestId("push-turn-on")).toBeOnTheScreen();
    expect(methods).toEqual(["DELETE"]);
    expect(phone.forget).toHaveBeenCalled();
    expect(phone.keepChoice).toHaveBeenCalledWith(USER, "off");
  });

  it("offers it again after Not now", async () => {
    phoneSays("askable", "off");
    await renderWithApi(<PushPhoneCard />, setUp().api);
    expect(await screen.findByTestId("push-turn-on")).toBeOnTheScreen();
  });

  it("sends a person whose phone refuses to its settings", async () => {
    phoneSays("blocked", null);
    await renderWithApi(<PushPhoneCard />, setUp().api);
    expect(await screen.findByTestId("push-open-settings")).toBeOnTheScreen();
  });
});
