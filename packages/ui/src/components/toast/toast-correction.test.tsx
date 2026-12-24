import { useState } from "react";
import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Sheet } from "../sheet";
import { useToast } from "./toast-provider";
import type { ToastOptions } from "./toast.types";

const CHECK: ToastOptions = { title: "Check the fields", tone: "danger", isCorrection: true };
const CHECK_NEXT: ToastOptions = { ...CHECK, description: "City: Enter the city" };
const FAILED: ToastOptions = { title: "We couldn’t save the note", tone: "danger" };
const SAVED: ToastOptions = { title: "Note saved", tone: "success" };

const press = (words: string) => fireEvent.press(screen.getByText(words));

function Page() {
  const toasts = useToast();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Text onPress={() => setIsOpen(true)}>Add a note</Text>
      <Text onPress={() => toasts.show(FAILED)}>Fail on the page</Text>
      <Text onPress={() => toasts.show(CHECK)}>Check on the page</Text>
      <Text onPress={() => toasts.show(SAVED)}>Save on the page</Text>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="Note" testID="form">
        <Text onPress={() => toasts.show(CHECK)}>Check</Text>
        <Text onPress={() => toasts.show(CHECK_NEXT)}>Check the next</Text>
        <Text onPress={() => toasts.show(FAILED)}>Fail</Text>
        <Text onPress={() => toasts.show(SAVED)}>Save</Text>
        <Text onPress={() => setIsOpen(false)}>Cancel</Text>
      </Sheet>
    </>
  );
}

// What asks for a field to be put right is over once it was put right, or its form is gone.
describe("a toast that asks for a correction", () => {
  it("gives way to what the next try comes to, kept or refused", async () => {
    await renderWithProviders(<Page />);
    await press("Check on the page");
    await press("Save on the page");
    expect(screen.queryByText("Check the fields")).toBeNull();
    expect(screen.getByText("Note saved")).toBeOnTheScreen();
    await press("Check on the page");
    await press("Fail on the page");
    expect(screen.queryByText("Check the fields")).toBeNull();
  });

  it("is one toast, for the field that is wrong now", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Check");
    await press("Check the next");
    expect(screen.getAllByText("Check the fields")).toHaveLength(1);
    expect(screen.getByText("City: Enter the city")).toBeOnTheScreen();
  });

  it("goes with its pop-up, and one from the page stays", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Check");
    await press("Cancel");
    expect(screen.queryByText("Check the fields")).toBeNull();
    await press("Check on the page");
    await press("Add a note");
    await press("Cancel");
    expect(screen.getByText("Check the fields")).toBeOnTheScreen();
  });
});

describe("a problem in a pop-up", () => {
  it("is over once the pop-up’s own work went through", async () => {
    await renderWithProviders(<Page />);
    await press("Add a note");
    await press("Fail");
    await press("Save");
    expect(screen.queryByText(FAILED.title)).toBeNull();
    expect(screen.getByText("Note saved")).toBeOnTheScreen();
  });

  it("leaves a problem of the page’s own alone", async () => {
    await renderWithProviders(<Page />);
    await press("Fail on the page");
    await press("Add a note");
    await press("Save");
    expect(screen.getByText(FAILED.title)).toBeOnTheScreen();
  });
});
