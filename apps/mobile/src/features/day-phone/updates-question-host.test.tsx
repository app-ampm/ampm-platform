import { onlineManager } from "@tanstack/react-query";

import type { KeptDay } from "@ampm/api-client";

import { setAccessToken, getAccessToken } from "@/lib/session";
import { holdPage } from "@/navigation/held-pages";
import { SignOutButton } from "@/navigation/sign-out-button";

import { offlineFetch, renderWithApi } from "../../test/api";
import { act, fireEvent, screen, waitFor } from "../../test/render";
import { UpdatesQuestionHost } from "./updates-question-host";

/* D-415: nobody loses what only their phone has by signing out without knowing it. */

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));

const SIGNED_IN = "signed-in";
/** A phone on which nobody is known to be signed in any more: how many updates it has is all it can say. */
const keeperWith = (unsent: KeptDay["unsent"]): KeptDay => ({
  ...{ open: async () => null, put: async () => null, waiting: async () => null },
  ...{ decided: async () => undefined, seen: async () => undefined, unsent },
  ...{ signedOut: () => undefined, subscribe: () => () => undefined, standing: async () => null },
  photos: { put: async () => null, next: async () => null, decided: async () => undefined },
});
const open = async (count: number | null) => {
  await renderWithApi(
    <>
      <SignOutButton />
      <UpdatesQuestionHost />
    </>,
    offlineFetch,
    { kept: keeperWith(async () => count) },
  );
  await fireEvent.press(screen.getByText("Sign out"));
};

beforeEach(() => {
  mockReplace.mockClear();
  setAccessToken(SIGNED_IN);
});
afterEach(() => act(() => onlineManager.setOnline(true)));

it("asks before signing out loses updates, and goes when they say so", async () => {
  onlineManager.setOnline(false);
  await open(3);
  expect(await screen.findByText("3 updates haven’t reached AMPM")).toBeOnTheScreen();
  expect(
    screen.getByText(
      "They are only on this phone, and signing out loses them. Stay signed in and they are sent as soon as there is a signal.",
    ),
  ).toBeOnTheScreen();
  expect(getAccessToken()).toBe(SIGNED_IN);
  expect(mockReplace).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText("Sign out anyway"));
  expect(getAccessToken()).toBeNull();
  expect(mockReplace).toHaveBeenCalledWith("/sign-in");
});

it("changes nothing for somebody who stays", async () => {
  await open(1);
  expect(await screen.findByText("One update hasn’t reached AMPM")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Stay signed in"));
  expect(getAccessToken()).toBe(SIGNED_IN);
  expect(mockReplace).not.toHaveBeenCalled();
});

it("signs out at once where nothing waits", async () => {
  await open(0);
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/sign-in"));
  expect(getAccessToken()).toBeNull();
});

it("asks as well where the phone can't say what it has", async () => {
  await open(null);
  expect(await screen.findByText("Something may not have reached AMPM")).toBeOnTheScreen();
  expect(getAccessToken()).toBe(SIGNED_IN);
});

it("leaves alone whoever signed in while the phone was asked", async () => {
  let answer = (_count: number): void => undefined;
  const asked = new Promise<number>((resolve) => (answer = resolve));
  await renderWithApi(<SignOutButton />, offlineFetch, { kept: keeperWith(() => asked) });
  await fireEvent.press(screen.getByText("Sign out"));
  setAccessToken("somebody-else");
  await act(async () => answer(0));
  expect(getAccessToken()).toBe("somebody-else");
  expect(mockReplace).not.toHaveBeenCalled();
});

it("asks once, also of a page with something unsaved on it", async () => {
  const ask = jest.fn();
  const letGo = holdPage({ ask, letGo: jest.fn() });
  await open(2);
  expect(await screen.findByText(/What isn’t saved on the page you have open/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Sign out anyway"));
  expect(ask).not.toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  letGo();
});
