import { Image } from "expo-image";

import { Button } from "@ampm/ui";

import { PUSH_PHONE } from "@/lib/push/push-phone";
import { getAccessToken, setAccessToken } from "@/lib/session";

import { offlineFetch, ok, renderWithApi } from "../test/api";
import { fireEvent, screen, waitFor } from "../test/render";
import { noteAddress } from "./return-address";
import { useGoToSignIn } from "./sign-in";
import { useSignOut } from "./sign-out";

const mockKeeper = {
  forget: jest.fn(async () => undefined),
  signedOut: jest.fn(async () => undefined),
};
jest.mock("@/lib/day-store/keeper", () => ({
  get DAY_KEEPER() {
    return mockKeeper;
  },
}));
jest.mock("@/lib/env", () => ({ env: { EXPO_PUBLIC_IDENTITY_PROVIDER: "ampm" } }));

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));

function SignOut() {
  return <Button onPress={useSignOut()}>Sign out</Button>;
}

function SessionOver() {
  return <Button onPress={useGoToSignIn()}>Sign in again</Button>;
}

beforeEach(() => jest.clearAllMocks());

const SIGNED_IN = "signed-in";

describe("useSignOut", () => {
  it("stops pushes on the phone and leaves, with no connection", async () => {
    const forget = jest.spyOn(PUSH_PHONE, "forget");
    setAccessToken(SIGNED_IN);
    await renderWithApi(<SignOut />, offlineFetch);
    await fireEvent.press(screen.getByText("Sign out"));
    expect(forget).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("forgets the pictures the app loaded, in memory and on the phone", async () => {
    const memory = jest.spyOn(Image, "clearMemoryCache").mockResolvedValue(true);
    const disk = jest.spyOn(Image, "clearDiskCache").mockResolvedValue(true);
    setAccessToken(SIGNED_IN);
    await renderWithApi(<SignOut />, offlineFetch);
    await fireEvent.press(screen.getByText("Sign out"));
    expect(memory).toHaveBeenCalledTimes(1);
    expect(disk).toHaveBeenCalledTimes(1);
  });

  it("lets go of the token and all the phone keeps before AMPM is told, with the token it had", async () => {
    setAccessToken(SIGNED_IN);
    const heldWhenTold: (string | null)[] = [];
    const told = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
      heldWhenTold.push(getAccessToken());
      return ok({ acknowledged: true });
    });
    await renderWithApi(<SignOut />, told);
    await fireEvent.press(screen.getByText("Sign out"));
    expect(mockKeeper.forget).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(told).toHaveBeenCalledTimes(1));
    expect(heldWhenTold).toEqual([null]);
    expect(String(told.mock.calls[0]?.[0])).toContain("/auth/sign-out");
    expect(told.mock.calls[0]?.[1]?.headers).toMatchObject({
      authorization: `Bearer ${SIGNED_IN}`,
    });
  });
});

describe("useGoToSignIn", () => {
  it("drops a token AMPM refuses, and keeps what its owner did that AMPM hasn't heard of", async () => {
    setAccessToken(SIGNED_IN);
    mockKeeper.signedOut.mockClear();
    const told = jest.fn((_input: RequestInfo | URL) => offlineFetch(""));
    await renderWithApi(<SessionOver />, told);
    await fireEvent.press(screen.getByText("Sign in again"));
    expect(getAccessToken()).toBeNull();
    expect(mockKeeper.signedOut).toHaveBeenCalledTimes(1);
    expect(mockKeeper.forget).not.toHaveBeenCalled();
    expect(told).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("has sign-in come back to the page that was open, where signing out leaves no trace (D-466)", async () => {
    noteAddress("/portal/requests/018f");
    await renderWithApi(
      <>
        <SessionOver />
        <SignOut />
      </>,
      offlineFetch,
    );
    await fireEvent.press(screen.getByText("Sign in again"));
    const params = { to: "/portal/requests/018f" };
    expect(mockReplace).toHaveBeenLastCalledWith({ pathname: "/sign-in", params });
    await fireEvent.press(screen.getByText("Sign out"));
    expect(mockReplace).toHaveBeenLastCalledWith("/sign-in");
  });
});
