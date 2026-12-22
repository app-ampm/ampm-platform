import { useState } from "react";
import { Stack, useRouter } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { Input, PageHoldContext, Sheet, ThemeProvider } from "@ampm/ui";

import { PageHold } from "./page-hold";

function Leads() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push("/chat")}>
      <Text>Open the chat</Text>
    </Pressable>
  );
}

function Chat() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(true);
  const [note, setNote] = useState("");
  return (
    <>
      <Pressable onPress={() => router.back()}>
        <Text>Go back</Text>
      </Pressable>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="Add a note">
        <Input label="Note" value={note} onChangeText={setNote} testID="note" />
      </Sheet>
    </>
  );
}

const ROUTES = {
  _layout: () => (
    <ThemeProvider initialPreference="dark">
      <Stack
        screenLayout={({ children }) => (
          <PageHoldContext value={PageHold}>{children}</PageHoldContext>
        )}
      />
    </ThemeProvider>
  ),
  leads: Leads,
  chat: Chat,
};

const HIDDEN_TOO = { includeHiddenElements: true };
const goBack = () => fireEvent.press(screen.getByText("Go back", HIDDEN_TOO));

async function openChat() {
  const app = await renderRouter(ROUTES, { initialUrl: "/leads" });
  await fireEvent.press(screen.getByText("Open the chat"));
  expect(app.getPathname()).toBe("/chat");
  return app;
}

describe("PageHold", () => {
  it("lets the page go while the form over it is as it was", async () => {
    const app = await openChat();
    await goBack();
    expect(app.getPathname()).toBe("/leads");
  });

  it("asks about the form instead of leaving the page, once something was typed", async () => {
    const app = await openChat();
    await fireEvent.changeText(screen.getByTestId("note"), "Wants a lake view");
    await goBack();
    expect(app.getPathname()).toBe("/chat");
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Leave it" }));
    expect(app.getPathname()).toBe("/chat");
    expect(screen.queryByText("Add a note")).toBeNull();
    await goBack();
    expect(app.getPathname()).toBe("/leads");
  });
});
