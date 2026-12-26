import { router, usePathname, type Href } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { useState, type ReactNode } from "react";
import { Text } from "react-native";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { SilentApi } from "@/test/api";
import { Button, Drawer, Input, Sheet, ThemeProvider, ToastProvider } from "@ampm/ui";

import { AppStack } from "./app-stack";
import { askHeldPage } from "./held-pages";
import { PageInFront } from "./page-in-front";
import { useUnsavedPage } from "./use-unsaved-page";

// The chrome reads `/me` to draw the rail; these tests are about the pages inside it.
jest.mock("./app-chrome", () => ({
  AppChrome: ({ children }: { readonly children: ReactNode }) => children,
}));

type LinkListener = (url: string) => void;

/** The router, listening for links opened from outside the app: in a message, an email, another app. */
const phone: { listener: LinkListener | null } = { listener: null };

/** Opens a page of the app by a link from outside, as the phone does. */
async function openLink(path: string) {
  await act(async () => phone.listener?.(`ampm://${path}`));
}

function Leads() {
  return <Button onPress={() => router.push("/lead" as Href)}>Open the lead</Button>;
}

function Lead() {
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState("");
  return (
    <>
      <Text>{`Lead at ${usePathname()}`}</Text>
      <Button onPress={() => setIsOpen(true)}>Add a note</Button>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="A new note" testID="sheet">
        <Input label="Note" value={note} onChangeText={setNote} testID="note" />
      </Sheet>
    </>
  );
}

/** A form with a page of its own, which asks from under another page when somebody signs out there. */
function Form() {
  const [words, setWords] = useState("");
  const page = useUnsavedPage(words !== "");
  return (
    <>
      <Input label="Words" value={words} onChangeText={setWords} testID="words" />
      <UnsavedSheet {...page} />
    </>
  );
}

/** What stands outside the pages, as the menu and its drawer do. */
function Menu() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onPress={() => setIsOpen(true)}>Open the menu</Button>
      <Drawer open={isOpen} onClose={() => setIsOpen(false)} title="Menu">
        <Text>The whole menu</Text>
      </Drawer>
    </>
  );
}

const ROUTES = {
  "+native-intent": {
    legacy_subscribe: (listener: LinkListener) => {
      phone.listener = listener;
      return () => undefined;
    },
  },
  _layout: () => (
    <ThemeProvider initialPreference="dark">
      <SilentApi>
        <ToastProvider>
          <PageInFront>
            <Menu />
            <AppStack />
          </PageInFront>
        </ToastProvider>
      </SilentApi>
    </ThemeProvider>
  ),
  leads: Leads,
  lead: Lead,
  form: Form,
  chat: () => <Text>The chat</Text>,
};

const HIDDEN_TOO = { includeHiddenElements: true };
const press = (words: string) => fireEvent.press(screen.getByText(words, HIDDEN_TOO));
const sheet = () => screen.queryByText("A new note", HIDDEN_TOO);
const question = () => screen.queryByText("Leave without saving?", HIDDEN_TOO);

/** The lead's page over the list of leads, with its sheet open and, if given, words typed in it. */
async function openSheet(words?: string) {
  const app = await renderRouter(ROUTES, { initialUrl: "/leads" });
  await press("Open the lead");
  await press("Add a note");
  expect(sheet()).toBeOnTheScreen();
  if (words) await fireEvent.changeText(screen.getByTestId("note"), words);
  return app;
}

describe("an open sheet when a link from outside opens another page", () => {
  it("closes with its page, and stays closed when the person comes back", async () => {
    const app = await openSheet();
    await openLink("chat");
    expect(app.getPathname()).toBe("/chat");
    expect(sheet()).toBeNull();
    await act(async () => router.back());
    expect(app.getPathname()).toBe("/lead");
    expect(sheet()).toBeNull();
  });

  it("closes as well when a notification opens the page", async () => {
    const app = await openSheet();
    await act(async () => router.push("/chat" as Href));
    expect(app.getPathname()).toBe("/chat");
    expect(sheet()).toBeNull();
  });

  it("asks before what was typed is lost, and shows the link's page to whoever leaves it", async () => {
    const app = await openSheet("Wants a lake view");
    await openLink("chat");
    expect(question()).toBeOnTheScreen();
    await press("Leave it");
    expect(app.getPathname()).toBe("/chat");
    expect(sheet()).toBeNull();
    expect(question()).toBeNull();
  });

  it("takes whoever stays back to the page, with what they typed", async () => {
    const app = await openSheet("Wants a lake view");
    await openLink("chat");
    await press("Stay here");
    expect(app.getPathname()).toBe("/lead");
    expect(question()).toBeNull();
    expect(screen.getByTestId("note")).toHaveDisplayValue("Wants a lake view");
  });

  it("asks too when the link's page lies underneath: it opens over this one and never takes it away", async () => {
    const app = await openSheet("Wants a lake view");
    await openLink("leads");
    expect(app.getPathname()).toBe("/leads");
    expect(question()).toBeOnTheScreen();
    await press("Stay here");
    expect(app.getPathname()).toBe("/lead");
    expect(screen.getByTestId("note")).toHaveDisplayValue("Wants a lake view");
  });

  it("stays when only the address's parameters change", async () => {
    const app = await openSheet("Wants a lake view");
    await openLink("lead?stage=new");
    expect(app.getSearchParams()).toEqual({ stage: "new" });
    expect(question()).toBeNull();
    expect(screen.getByTestId("note")).toHaveDisplayValue("Wants a lake view");
    await fireEvent.changeText(screen.getByTestId("note"), "");
    await openLink("lead?stage=won");
    expect(app.getSearchParams()).toEqual({ stage: "won" });
    expect(sheet()).toBeOnTheScreen();
  });
});

describe("what is part of no page", () => {
  const menu = () => screen.queryByText("The whole menu", HIDDEN_TOO);

  it("goes when a link opens another page, not when a filter changes the address", async () => {
    await renderRouter(ROUTES, { initialUrl: "/leads" });
    await press("Open the menu");
    await openLink("leads?stage=new");
    expect(menu()).toBeOnTheScreen();
    await openLink("chat");
    expect(menu()).toBeNull();
  });

  it("asks for a page that lies behind, and stops when a link opens yet another", async () => {
    const app = await renderRouter(ROUTES, { initialUrl: "/form" });
    await fireEvent.changeText(screen.getByTestId("words"), "A lake view");
    await openLink("chat");
    expect(question()).toBeNull();
    await act(async () => askHeldPage(jest.fn()));
    expect(question()).toBeOnTheScreen();
    await openLink("leads");
    expect(app.getPathname()).toBe("/leads");
    expect(question()).toBeNull();
  });
});
