import { useState } from "react";
import { Platform, StyleSheet, Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { spyOnAnnounce } from "../../test/announce";
import { act, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { Drawer } from "../drawer";
import { Input } from "../input";
import { Sheet } from "../sheet";
import { useToast } from "./toast-provider";
import type { ToastOptions } from "./toast.types";
import { DEFAULT_TOAST_DURATION_MS } from "./use-toast-items";

const FAILED: ToastOptions = { title: "We couldn’t save the note", tone: "danger" };
const SAVED: ToastOptions = { title: "Note saved", tone: "success" };

const HIDDEN_TOO = { includeHiddenElements: true };
const press = (words: string) => fireEvent.press(screen.getByText(words, HIDDEN_TOO));
/** By its role, so it fails when a screen reader could not reach the cross. */
const pressDismiss = () => fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
const inside = (testID: string) => within(screen.getByTestId(testID, HIDDEN_TOO));
const failure = () => screen.queryAllByText(FAILED.title, HIDDEN_TOO);

/** A page with a form over it, and a list to choose from over that. */
function Page() {
  const toasts = useToast();
  const [isFormOpen, setFormOpen] = useState(false);
  const [isListOpen, setListOpen] = useState(false);
  const [note, setNote] = useState("");
  const saveAndClose = () => {
    toasts.show(SAVED);
    setFormOpen(false);
  };
  return (
    <>
      <Text onPress={() => setFormOpen(true)}>Add a note</Text>
      <Text onPress={() => toasts.show(FAILED)}>Fail on the page</Text>
      <Sheet open={isFormOpen} onClose={() => setFormOpen(false)} title="Note" testID="form">
        <Input label="Note" value={note} onChangeText={setNote} testID="note" />
        <Text onPress={() => toasts.show(FAILED)}>Save</Text>
        <Text onPress={saveAndClose}>Save well</Text>
        <Text onPress={() => setFormOpen(false)}>Cancel</Text>
        <Text onPress={() => setListOpen(true)}>Choose</Text>
        <Sheet open={isListOpen} onClose={() => setListOpen(false)} title="List" testID="list">
          <Text onPress={() => toasts.show(FAILED)}>Take it</Text>
          <Text onPress={() => setListOpen(false)}>Back to the form</Text>
        </Sheet>
      </Sheet>
    </>
  );
}

// A pop-up is a window of its own above the app's: what the app draws lies behind it.
describe("a toast while a pop-up is open", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("is drawn inside the pop-up, once, and closes there", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Save");
    expect(inside("form").getByText(FAILED.title)).toBeOnTheScreen();
    expect(failure()).toHaveLength(1);
    await pressDismiss();
    expect(failure()).toHaveLength(0);
    expect(inside("form").getByText("Save")).toBeOnTheScreen();
  });

  it("stays on the page when the pop-up closes, until it is closed", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Save");
    await press("Cancel");
    expect(screen.queryByTestId("form")).toBeNull();
    await act(() => jest.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS * 30));
    expect(failure()).toHaveLength(1);
    await pressDismiss();
    expect(failure()).toHaveLength(0);
  });

  it("comes over the pop-up when it was open on the page before", async () => {
    await renderWithProviders(<Page />);
    await press("Fail on the page");
    await press("Add a note");
    expect(inside("form").getByText(FAILED.title)).toBeOnTheScreen();
    expect(failure()).toHaveLength(1);
  });

  it("goes to the topmost pop-up, and back to the one below", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Choose");
    await press("Take it");
    expect(inside("list").getByText(FAILED.title)).toBeOnTheScreen();
    expect(failure()).toHaveLength(1);
    await press("Back to the form");
    expect(screen.queryByTestId("list")).toBeNull();
    expect(inside("form").getByText(FAILED.title)).toBeOnTheScreen();
    expect(failure()).toHaveLength(1);
  });

  // On a phone the question stands in the form's own window, over it: the message stands over both.
  it("can be closed while the form asks “Leave without saving?”", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await press("Save");
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Stay here" })).toBeOnTheScreen();
    // iOS reads the innermost modal view alone, wherever it is in the window: a second one hides the toast.
    const drawn = JSON.stringify(screen.toJSON());
    expect(drawn.match(/"accessibilityViewIsModal":true/g)).toHaveLength(1);
    await pressDismiss();
    expect(failure()).toHaveLength(0);
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
  });

  it("confirms on the page what closed the pop-up, and goes after its four seconds", async () => {
    const announce = spyOnAnnounce();
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Save well");
    expect(screen.getByText(SAVED.title)).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledTimes(1);
    await act(() => jest.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS + 1));
    expect(screen.queryByText(SAVED.title)).toBeNull();
  });

  it("is heard once and arrives once, however many windows it goes through", async () => {
    const announce = spyOnAnnounce();
    await renderWithProviders(<Page />);
    await press("Fail on the page");
    await press("Add a note");
    await press("Choose");
    const card = StyleSheet.flatten(screen.getByTestId("toast-1").props.style);
    expect(card.transform).toEqual([{ translateY: 0 }]);
    await press("Back to the form");
    await press("Cancel");
    expect(failure()).toHaveLength(1);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  // The client's top menu gives the screens under it, and so their pop-ups, an inset of its own height.
  it("stays at the height it had on the page, whatever the pop-up keeps clear", async () => {
    await renderWithProviders(
      <SafeAreaInsetsContext.Provider value={{ top: 98, bottom: 0, left: 0, right: 0 }}>
        <Page />
      </SafeAreaInsetsContext.Provider>,
    );
    const height = () => StyleSheet.flatten(screen.getByTestId("toast-viewport").props.style).top;
    await press("Fail on the page");
    const onThePage = height();
    await press("Add a note");
    expect(inside("form").getByText(FAILED.title)).toBeOnTheScreen();
    expect(height()).toBe(onThePage);
  });

  it("is a live region only where it first appears on Android, where a second one would speak", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Save");
    expect(screen.getByTestId("toast-1").props.accessibilityLiveRegion).toBe("polite");
    await press("Cancel");
    expect(screen.getByTestId("toast-1").props.accessibilityLiveRegion).toBeUndefined();
  });

  it("is drawn over the menu's drawer too, and its cross can be reached", async () => {
    await renderWithProviders(<OpenMenu />);
    await press("Sign out");
    expect(inside("menu").getByText(FAILED.title)).toBeOnTheScreen();
    expect(failure()).toHaveLength(1);
    await pressDismiss();
    expect(failure()).toHaveLength(0);
  });
});

function OpenMenu() {
  const toasts = useToast();
  return (
    <Drawer open onClose={() => undefined} title="Menu" testID="menu">
      <Text onPress={() => toasts.show(FAILED)}>Sign out</Text>
    </Drawer>
  );
}
