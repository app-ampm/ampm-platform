import { Stack, useRouter } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { usePageTitle } from "./use-page-title";

function Layout() {
  usePageTitle();
  return <Stack />;
}

function Leads() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push("/leads/018f")}>
      <Text>Priya and Dev</Text>
    </Pressable>
  );
}

function Lead() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()}>
      <Text>Back</Text>
    </Pressable>
  );
}

describe("usePageTitle", () => {
  const tab = { title: "AMPM" };
  beforeAll(() => {
    Object.defineProperty(globalThis, "document", { value: tab, configurable: true });
  });
  afterAll(() => {
    Reflect.deleteProperty(globalThis, "document");
  });

  it("names the browser's tab after the page, and again on the way back", async () => {
    await renderRouter(
      { _layout: Layout, "leads/index": Leads, "leads/[id]": Lead },
      { initialUrl: "/leads" },
    );
    expect(tab.title).toBe("Leads, AMPM");
    await fireEvent.press(screen.getByText("Priya and Dev"));
    expect(tab.title).toBe("Lead, AMPM");
    await fireEvent.press(screen.getByText("Back"));
    expect(tab.title).toBe("Leads, AMPM");
  });
});
