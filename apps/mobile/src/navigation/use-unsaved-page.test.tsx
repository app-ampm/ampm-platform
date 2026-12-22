import { useState } from "react";
import { Stack, useRouter, type Href } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { Input, ThemeProvider } from "@ampm/ui";

import { askHeldPage } from "./held-pages";
import { leaveForSignIn } from "./leave-for-sign-in.web";
import { useUnsavedPage } from "./use-unsaved-page";

/** A page with one way on, as a list, a menu or the account's sign-out is. */
function Way({ words, onPress }: { readonly words: string; readonly onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <Text>{words}</Text>
    </Pressable>
  );
}

function List() {
  const router = useRouter();
  return <Way words="Write" onPress={() => router.push("/form" as Href)} />;
}

function Form() {
  const router = useRouter();
  const [words, setWords] = useState("");
  const page = useUnsavedPage(words !== "");
  const save = (): void => {
    page.letGo();
    router.replace("/saved" as Href);
  };
  return (
    <>
      <Input label="Words" value={words} onChangeText={setWords} testID="words" />
      <Way words="Back" onPress={() => router.back()} />
      <Way words="Save" onPress={save} />
      <Way words="Look something up" onPress={() => router.push("/other" as Href)} />
      <UnsavedSheet {...page} />
    </>
  );
}

function Other() {
  const router = useRouter();
  const signOut = (): void => leaveForSignIn(router);
  return <Way words="Sign out" onPress={() => askHeldPage(signOut) || signOut()} />;
}

const ROUTES = {
  _layout: () => (
    <ThemeProvider initialPreference="dark">
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  ),
  list: List,
  form: Form,
  other: Other,
  saved: () => <Text>Saved</Text>,
  "sign-in": () => <Text>Sign in</Text>,
};

const HIDDEN_TOO = { includeHiddenElements: true };
const press = (words: string) => fireEvent.press(screen.getByText(words, HIDDEN_TOO));
const question = () => screen.queryByText("Leave without saving?", HIDDEN_TOO);

async function openForm(words?: string) {
  const app = await renderRouter(ROUTES, { initialUrl: "/list" });
  await press("Write");
  expect(app.getPathname()).toBe("/form");
  if (words) await fireEvent.changeText(screen.getByTestId("words"), words);
  return app;
}

describe("useUnsavedPage", () => {
  it("lets a page with nothing on it go at once", async () => {
    const app = await openForm();
    await press("Back");
    expect(app.getPathname()).toBe("/list");
  });

  it("asks before what is on it is lost, and keeps it", async () => {
    const app = await openForm("A lake view");
    await press("Back");
    expect(app.getPathname()).toBe("/form");
    expect(question()).toBeOnTheScreen();
    await press("Stay here");
    expect(question()).toBeNull();
    expect(screen.getByTestId("words")).toHaveDisplayValue("A lake view");
  });

  it("goes on with the step it stopped once told to leave", async () => {
    const app = await openForm("A lake view");
    await press("Back");
    await press("Leave it");
    expect(app.getPathname()).toBe("/list");
    expect(question()).toBeNull();
  });

  it("asks nothing on the way on from a save", async () => {
    const app = await openForm("A lake view");
    await press("Save");
    expect(app.getPathname()).toBe("/saved");
    expect(question()).toBeNull();
  });

  it("asks before a sign-out from another page, then leaves nothing under sign-in", async () => {
    const app = await openForm("A lake view");
    await press("Look something up");
    expect(app.getPathname()).toBe("/other");
    await press("Sign out");
    expect(app.getPathname()).toBe("/other");
    await press("Leave it");
    expect(app.getPathname()).toBe("/sign-in");
    expect(screen.queryByTestId("words", HIDDEN_TOO)).toBeNull();
  });

  it("asks nobody about a page that has gone", async () => {
    await openForm("A lake view");
    await press("Back");
    await press("Leave it");
    expect(askHeldPage(jest.fn())).toBe(false);
  });
});
