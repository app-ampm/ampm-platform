import { useRouter, type Href } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { AccessibilityInfo, Pressable, Text } from "react-native";

import { ThemeProvider, ToastProvider } from "@ampm/ui";

import { SilentApi } from "@/test/api";

import { AppStack } from "./app-stack";
import { arrivalsAfter, NO_ARRIVALS } from "./use-page-motion";

jest.mock("./app-chrome", () => ({
  AppChrome: ({ children }: { readonly children: ReactNode }) => children,
}));

/** What the phone's own stack is told about the page the words are on. */
function motionOf(words: string): unknown {
  let host = screen.getByText(words, { includeHiddenElements: true }).parent;
  while (host && host.props.stackAnimation === undefined) host = host.parent;
  return host?.props.stackAnimation;
}

function Page({ words }: { readonly words: string }) {
  const router = useRouter();
  const ways = {
    "Open lead": () => router.push("/lead" as Href),
    "Swap to clients": () => router.replace("/clients" as Href),
    "Tab to hotels": () => router.dismissTo("/hotels" as Href),
    Back: () => router.back(),
  };
  return (
    <>
      <Text>{words}</Text>
      {Object.entries(ways).map(([name, go]) => (
        <Pressable key={name} onPress={go}>
          <Text>{`${name} from ${words}`}</Text>
        </Pressable>
      ))}
    </>
  );
}

const PAGES = {
  _layout: () => <AppStack />,
  leads: () => <Page words="leads" />,
  clients: () => <Page words="clients" />,
  hotels: () => <Page words="hotels" />,
  lead: () => <Page words="lead" />,
};

const openLeads = () =>
  renderRouter(PAGES, {
    initialUrl: "/leads",
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <ThemeProvider initialPreference="dark">
        <SilentApi>
          <ToastProvider>{children}</ToastProvider>
        </SilentApi>
      </ThemeProvider>
    ),
  });

const press = (words: string) =>
  fireEvent.press(screen.getByText(words, { includeHiddenElements: true }));

describe("the movement of pages", () => {
  afterEach(() => jest.restoreAllMocks());

  it("slides a page in over the one it opens from, as the phone does", async () => {
    await openLeads();
    await press("Open lead from leads");
    expect(motionOf("lead")).toBe("default");
  });

  it("crosses over to a page that takes the other's place, by a tab or a swap", async () => {
    await openLeads();
    await press("Swap to clients from leads");
    expect(motionOf("clients")).toBe("fade");
    await press("Tab to hotels from clients");
    expect(motionOf("hotels")).toBe("fade");
  });

  it("crosses over from a page that lay over another, and leaves the one beneath as it came", async () => {
    await openLeads();
    await press("Open lead from leads");
    await press("Tab to hotels from lead");
    expect(motionOf("hotels")).toBe("fade");
    await press("Open lead from hotels");
    expect(motionOf("lead")).toBe("default");
    expect(motionOf("hotels")).toBe("fade");
  });

  it("jumps with Reduce Motion on", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await openLeads();
    await press("Open lead from leads");
    expect(motionOf("lead")).toBe("none");
  });
});

describe("arrivalsAfter", () => {
  const start = arrivalsAfter(NO_ARRIVALS, ["home"]);

  it("knows a page that opened over another from one that took its place", () => {
    expect([...start.inPlace]).toEqual([]);
    expect([...arrivalsAfter(start, ["home", "hotel"]).inPlace]).toEqual([]);
    expect([...arrivalsAfter(start, ["hotels"]).inPlace]).toEqual(["hotels"]);
  });

  it("remembers how a page came for as long as it is open, and forgets it after", () => {
    const swapped = arrivalsAfter(start, ["hotels"]);
    const deeper = arrivalsAfter(swapped, ["hotels", "hotel"]);
    expect([...deeper.inPlace]).toEqual(["hotels"]);
    expect([...arrivalsAfter(deeper, ["hotels"]).inPlace]).toEqual(["hotels"]);
    expect([...arrivalsAfter(deeper, ["enquiries"]).inPlace]).toEqual(["enquiries"]);
  });
});
