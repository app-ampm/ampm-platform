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
const heardAt = "2027-02-13T08:35:00.000Z";
const waiting = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    ...{ id: String(n), change: null, name: "Fire permit", wedding: null },
  }));
const keeperWith = (standing: KeptDay["standing"]): KeptDay => ({
  ...{ open: async () => null, put: async () => null, waiting: async () => null },
  ...{ decided: async () => undefined, seen: async () => undefined, standing },
  ...{ signedOut: () => undefined, subscribe: () => () => undefined },
});
const open = async (count: number) => {
  const standing = async () => ({
    ...{ heardAt, signInEndsAt: null, waiting: waiting(count), notTaken: [] },
  });
  await renderWithApi(
    <>
      <SignOutButton />
      <UpdatesQuestionHost />
    </>,
    offlineFetch,
    { kept: keeperWith(standing) },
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
