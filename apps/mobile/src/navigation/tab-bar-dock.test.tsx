import { useRouter, type Href } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Pressable, Text } from "react-native";

import { ApiProvider, ME_QUERY_KEY } from "@ampm/api-client";
import { motionMs } from "@ampm/tokens";
import { Screen, ThemeProvider, ToastProvider } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, TEST_API_BASE } from "../test/api";
import { CLIENT } from "./app-chrome.fixtures";
import { AppStack } from "./app-stack";
import { AppTabBar } from "./app-tab-bar";

// The chrome draws nothing on a phone; these tests are about the stack and the bar over it.
jest.mock("./app-chrome", () => ({
  AppChrome: ({ children }: { readonly children: ReactNode }) => children,
}));

const BAR = "app-tab-bar";
const HIDDEN_TOO = { includeHiddenElements: true };
/** Every bar there is, the ones on pages underneath included. */
const bars = () => screen.queryAllByTestId(BAR, HIDDEN_TOO);

interface PageProps {
  readonly words: string;
  readonly tabBar?: ReactNode;
  readonly ways?: Readonly<Record<string, string>>;
}

/** A page with its bar, or without, and the ways on from it. */
function Page({ words, tabBar, ways = {} }: PageProps) {
  const router = useRouter();
  return (
    <Screen tabBar={tabBar}>
      <Text>{words}</Text>
      {Object.entries(ways).map(([name, href]) => (
        <Pressable key={name} onPress={() => router.push(href as Href)}>
          <Text>{name}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => router.back()}>
        <Text>{`Back from ${words}`}</Text>
      </Pressable>
      <Pressable onPress={() => router.replace("/sign-in")}>
        <Text>{`Sign out of ${words}`}</Text>
      </Pressable>
    </Screen>
  );
}

const PAGES = {
  _layout: () => <AppStack />,
  "portal/index": () => (
    <Page words="Home page" tabBar={<AppTabBar />} ways={{ Plan: "/portal/plan" }} />
  ),
  "portal/plan": () => <Page words="Plan page" tabBar={<AppTabBar />} />,
  "hotels/index": () => (
    <Page words="Hotels page" tabBar={<AppTabBar />} ways={{ Hotel: "/hotels/h1" }} />
  ),
  "hotels/[id]": () => <Page words="Hotel page" />,
  "sign-in": () => <Text>Sign-in page</Text>,
};

async function openAt(initialUrl: string) {
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, CLIENT);
  return renderRouter(PAGES, {
    initialUrl,
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <ApiProvider baseUrl={TEST_API_BASE} fetch={pendingFetch} queryClient={queryClient}>
        <ThemeProvider initialPreference="dark">
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </ApiProvider>
    ),
  });
}

const press = (words: string) => fireEvent.press(screen.getByText(words, HIDDEN_TOO));
const pressTab = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));
const afterItLeft = () => act(() => jest.advanceTimersByTime(motionMs.slow));

describe("TabBarDock", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setAccessToken("signed-in-token");
  });
  afterEach(async () => {
    // The pages go first: taken down on real timers, a page left by its tab never finishes leaving.
    await screen.unmount();
    jest.useRealTimers();
  });

  it("draws one bar, however many pages with a bar lie over each other", async () => {
    await openAt("/portal");
    expect(bars()).toHaveLength(1);
    await press("Plan");
    expect(screen.getByText("Plan page")).toBeOnTheScreen();
    expect(bars()).toHaveLength(1);
  });

  it("keeps the very same bar from tab to tab, with the open one marked", async () => {
    const app = await openAt("/portal");
    const [before] = bars();
    await pressTab("Hotels");
    expect(app.getPathname()).toBe("/hotels");
    expect(screen.getByRole("tab", { name: "Hotels" })).toBeSelected();
    expect(bars()).toHaveLength(1);
    // The same one, not a copy: it was never taken down.
    expect(bars()[0] === before).toBe(true);
  });

  it("lies outside the pages, so no page carries it along", async () => {
    await openAt("/portal");
    expect(bars()).toHaveLength(1);
    for (let host = bars()[0]?.parent; host; host = host.parent) {
      expect(host.type).not.toBe("RNSScreen");
    }
  });

  it("goes for a page without one, out of reach as it leaves, and comes back with the page before", async () => {
    await openAt("/hotels");
    await press("Hotel");
    expect(screen.getByText("Hotel page")).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Home" })).toBeNull();
    await afterItLeft();
    expect(bars()).toHaveLength(0);
    await press("Back from Hotel page");
    expect(screen.getByRole("tab", { name: "Hotels" })).toBeSelected();
  });

  it("is gone at once where nobody is signed in: it never asks who is there", async () => {
    await openAt("/portal");
    await press("Sign out of Home page");
    expect(screen.getByText("Sign-in page")).toBeOnTheScreen();
    expect(bars()).toHaveLength(0);
  });
});
