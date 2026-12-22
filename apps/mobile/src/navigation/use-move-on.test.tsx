import { Stack, useRouter, type Href } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { useMoveOn } from "./use-move-on";

/** The save's answer, which arrives when the test says so. */
let finishSave: () => void = () => undefined;

function Form() {
  const router = useRouter();
  const moveOn = useMoveOn();
  finishSave = () => moveOn(() => router.replace("/saved" as Href));
  return (
    <Pressable onPress={() => router.push("/other" as Href)}>
      <Text>Look something up</Text>
    </Pressable>
  );
}

function Other() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()}>
      <Text>Back</Text>
    </Pressable>
  );
}

const renderForm = () =>
  renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      form: Form,
      other: Other,
      saved: () => <Text>Saved</Text>,
    },
    { initialUrl: "/form" },
  );

describe("useMoveOn", () => {
  it("moves on at once from the page that shows", async () => {
    const app = await renderForm();
    await act(() => finishSave());
    expect(app.getPathname()).toBe("/saved");
  });

  it("leaves whoever has gone to another page there, and moves on when they come back", async () => {
    const app = await renderForm();
    await fireEvent.press(screen.getByText("Look something up"));
    await act(() => finishSave());
    expect(app.getPathname()).toBe("/other");
    await fireEvent.press(screen.getByText("Back"));
    expect(app.getPathname()).toBe("/saved");
  });
});
