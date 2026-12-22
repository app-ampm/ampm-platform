import { onlineManager } from "@tanstack/react-query";
import { Text } from "react-native";

import { failure, ok, offlineFetch, routedFetch, type FetchFn } from "../test/api";
import { CLIENT, STAFF } from "../features/account/account.fixtures";
import { act, screen } from "../test/render";
import { renderPages } from "../test/router";
import { StartPage } from "./start-page";

let mockSignedIn = true;
jest.mock("@/lib/session", () => ({
  ...jest.requireActual<object>("@/lib/session"),
  useIsSignedIn: () => mockSignedIn,
}));

const page = (name: string) => () => <Text>{name}</Text>;
const open = (fetchImpl: FetchFn) =>
  renderPages(
    {
      index: StartPage,
      home: page("The dashboard"),
      portal: page("The portal"),
      "sign-in": page("The sign-in page"),
    },
    { initialUrl: "/", fetchImpl },
  );

describe("StartPage", () => {
  beforeEach(() => {
    mockSignedIn = true;
  });
  afterEach(() => act(() => onlineManager.setOnline(true)));

  it("takes AMPM's people to their dashboard and a client to the portal", async () => {
    await open(routedFetch({ "/me": () => ok(STAFF) }));
    expect(await screen.findByText("The dashboard")).toBeOnTheScreen();
    await open(routedFetch({ "/me": () => ok(CLIENT) }));
    expect(await screen.findByText("The portal")).toBeOnTheScreen();
  });

  it("asks someone signed out to sign in, on this phone or by AMPM's word", async () => {
    await open(routedFetch({ "/me": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("The sign-in page")).toBeOnTheScreen();
    mockSignedIn = false;
    await open(offlineFetch);
    expect(await screen.findByText("The sign-in page")).toBeOnTheScreen();
  });

  it("says there is no signal, never to sign in, and goes on by itself once there is one", async () => {
    let fetchImpl: FetchFn = offlineFetch;
    await open((input, init) => fetchImpl(input, init));
    expect(await screen.findByText("No signal")).toBeOnTheScreen();
    expect(screen.queryByText("The sign-in page")).toBeNull();
    fetchImpl = routedFetch({ "/me": () => ok(CLIENT) });
    await act(() => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    expect(await screen.findByText("The portal")).toBeOnTheScreen();
  });
});
