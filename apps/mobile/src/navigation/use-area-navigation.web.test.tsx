import { useState } from "react";
import { Stack, useRouter, type Href } from "expo-router";
import {
  fireEvent,
  renderRouter,
  screen,
  type RenderRouterResult,
} from "expo-router/testing-library";
import { Pressable, Text, View } from "react-native";

import { KeptScreen } from "./kept-screen";
import { useAreaNavigation } from "./use-area-navigation.web";

/** The menu around the screens, as the staff rail and the client's top navigation are. */
function Menu() {
  const { link } = useAreaNavigation();
  const pages: readonly Href[] = ["/leads", "/hotels", "/enquiries", "/finance", "/account"];
  return pages.map((page) => (
    // eslint-disable-next-line no-restricted-syntax -- a press alone is tried here; no browser opens the address
    <Pressable key={String(page)} {...link(page)}>
      <Text>{`menu ${String(page)}`}</Text>
    </Pressable>
  ));
}

/** A page that shows whether it is the one that was left: its presses start again on a new one. */
function Page({ name }: { readonly name: string }) {
  const [presses, setPresses] = useState(0);
  const router = useRouter();
  return (
    <View>
      <Pressable onPress={() => setPresses(presses + 1)}>
        <Text>{`${name} pressed ${presses}`}</Text>
      </Pressable>
      <Pressable onPress={() => router.push("/leads/7")}>
        <Text>{`${name} opens a lead`}</Text>
      </Pressable>
      <Pressable onPress={() => router.back()}>
        <Text>{`${name} goes back`}</Text>
      </Pressable>
    </View>
  );
}

const page = (name: string) => () => <Page name={name} />;

const renderApp = (initialUrl: string) =>
  renderRouter(
    {
      _layout: () => (
        <>
          <Menu />
          <Stack
            screenOptions={{ headerShown: false }}
            screenLayout={({ route, children }) => (
              <KeptScreen routeKey={route.key}>{children}</KeptScreen>
            )}
          />
        </>
      ),
      leads: page("Leads"),
      "leads/[id]": page("Lead"),
      hotels: page("Hotels"),
      enquiries: page("Enquiries"),
      finance: page("Finance"),
      account: page("Account"),
    },
    { initialUrl },
  );

const press = (words: string) =>
  fireEvent.press(screen.getByText(words, { includeHiddenElements: true }));

interface StackState {
  readonly routes: readonly { readonly name: string; readonly state?: unknown }[];
}

const isStack = (value: unknown): value is StackState =>
  typeof value === "object" && value !== null && "routes" in value;

/** The names of the screens in the app's stack, the one that shows last. */
function stackNames(app: RenderRouterResult): string[] {
  let state: unknown = app.getRouterState();
  let names: string[] = [];
  while (isStack(state)) {
    names = state.routes.map((route) => route.name);
    state = state.routes[state.routes.length - 1]?.state;
  }
  return names;
}

describe("useAreaNavigation in a browser", () => {
  it("opens the area over the page it was pressed on, which is as it was on the way back", async () => {
    const app = await renderApp("/leads");
    await press("Leads pressed 0");
    await press("menu /hotels");
    expect(app.getPathname()).toBe("/hotels");
    await press("Hotels goes back");
    expect(app.getPathname()).toBe("/leads");
    expect(screen.getByText("Leads pressed 1")).toBeOnTheScreen();
  });

  it("shows an area that lies beneath again, as it was, never a second one", async () => {
    const app = await renderApp("/leads");
    await press("Leads pressed 0");
    await press("Leads opens a lead");
    expect(stackNames(app)).toEqual(["leads", "leads/[id]"]);
    await press("menu /leads");
    expect(app.getPathname()).toBe("/leads");
    expect(stackNames(app)).toEqual(["leads/[id]", "leads"]);
    expect(screen.getByText("Leads pressed 1")).toBeOnTheScreen();
  });

  it("does nothing on the page that is open already", async () => {
    const app = await renderApp("/leads");
    await press("menu /leads");
    expect(stackNames(app)).toEqual(["leads"]);
  });

  it("lets go of a page five screens down, and draws it again once Back reaches it", async () => {
    const app = await renderApp("/leads");
    const lead = () => screen.queryByText(/^Lead pressed/, { includeHiddenElements: true });
    await press("Leads opens a lead");
    for (const area of ["hotels", "enquiries", "finance", "account"]) await press(`menu /${area}`);
    expect(lead()).not.toBeNull();
    await press("menu /leads");
    expect(lead()).toBeNull();
    for (const name of ["Leads", "Account"]) await press(`${name} goes back`);
    expect(app.getPathname()).toBe("/finance");
    expect(lead()).not.toBeNull();
  });
});
