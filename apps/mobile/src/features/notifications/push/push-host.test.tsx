import type { MeResponse } from "@ampm/core";

import { PUSH_PHONE, clearTappedPush } from "@/lib/push/push-phone";
import { setAccessToken } from "@/lib/session";

import { ok, renderWithApi, routedFetch } from "../../../test/api";
import { act, waitFor } from "../../../test/render";
import { ME_SUBSCRIBER } from "../../portal/portal.fixtures";
import { PushHost } from "./push-host";

const ID = "0192f0c1-0000-7000-8000-000000000009";
const mockPush = jest.fn();
let mockPathname = "/portal";
let mockTapped: unknown = null;

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("@/lib/push/push-phone", () => ({
  useTappedPush: () => mockTapped,
  clearTappedPush: jest.fn(),
  PUSH_PHONE: {
    isSupported: true,
    permission: jest.fn(),
    registration: jest.fn(),
    forget: jest.fn(async () => undefined),
    readChoice: jest.fn(),
  },
}));

const phone = jest.mocked(PUSH_PHONE);

async function renderHost(me: MeResponse = ME_SUBSCRIBER) {
  const sent: unknown[] = [];
  const asked: string[] = [];
  await renderWithApi(
    <PushHost />,
    routedFetch({
      "/me": () => {
        asked.push("/me");
        return ok(me);
      },
      "/me/push-device": (init) => {
        if (init?.method === "PUT") sent.push(JSON.parse(String(init.body)));
        return ok({ available: true, registered: false });
      },
    }),
  );
  return { sent, asked };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPathname = "/portal";
  mockTapped = null;
  phone.permission.mockResolvedValue("granted");
  phone.readChoice.mockResolvedValue("on");
  phone.registration.mockResolvedValue({ token: "ExponentPushToken[abc]", platform: "ios" });
  setAccessToken("signed-in-token");
});

describe("PushHost, registering the phone", () => {
  it("registers again at the start for someone who turned notifications on", async () => {
    const { sent } = await renderHost();
    await waitFor(() =>
      expect(sent).toEqual([{ token: "ExponentPushToken[abc]", platform: "ios" }]),
    );
  });

  it("registers nothing for someone who was not asked here", async () => {
    phone.readChoice.mockResolvedValue(null);
    const { sent } = await renderHost();
    await waitFor(() => expect(phone.readChoice).toHaveBeenCalled());
    expect(phone.registration).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
  });

  it("forgets the phone again when the person signs out while Expo answers", async () => {
    let answer: (value: { token: string; platform: "ios" }) => void = () => undefined;
    phone.registration.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { sent } = await renderHost();
    await waitFor(() => expect(phone.registration).toHaveBeenCalled());
    await act(async () => setAccessToken(null));
    await act(async () => answer({ token: "ExponentPushToken[abc]", platform: "ios" }));
    expect(phone.forget).toHaveBeenCalled();
    expect(sent).toEqual([]);
  });
});

describe("PushHost, opening a tapped push", () => {
  it("opens what the push is about, once", async () => {
    mockTapped = { templateKey: "enquiry.status_changed", entityId: ID };
    await renderHost();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ID}`));
    expect(clearTappedPush).toHaveBeenCalled();
  });

  it.each(["/", "/sign-in"])(
    "keeps it for later on %s, and asks the API nothing",
    async (pathname) => {
      mockPathname = pathname;
      mockTapped = { templateKey: "enquiry.status_changed", entityId: ID };
      const { asked } = await renderHost();
      expect(asked).toEqual([]);
      expect(mockPush).not.toHaveBeenCalled();
      expect(clearTappedPush).not.toHaveBeenCalled();
    },
  );

  it("drops a push with nothing to open", async () => {
    mockTapped = { something: "else" };
    await renderHost();
    await waitFor(() => expect(clearTappedPush).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });
});
