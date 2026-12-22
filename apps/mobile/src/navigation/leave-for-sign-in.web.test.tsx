import { Stack, useRouter } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { leaveForSignIn } from "./leave-for-sign-in.web";

function Lead() {
  const router = useRouter();
  return (
    <>
      <Text>Priya and Dev, 14 lakh</Text>
      <Pressable onPress={() => router.push("/account")}>
        <Text>Your account</Text>
      </Pressable>
    </>
  );
}

function Account() {
  const router = useRouter();
  return (
    <Pressable onPress={() => leaveForSignIn(router)}>
      <Text>Sign out</Text>
    </Pressable>
  );
}

const renderApp = (initialUrl: string) =>
  renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      lead: Lead,
      account: Account,
      "sign-in": () => <Text>Sign in</Text>,
    },
    { initialUrl },
  );

const HIDDEN_TOO = { includeHiddenElements: true };

describe("leaveForSignIn in a browser", () => {
  it("leaves no page of the person under sign-in", async () => {
    const { getPathname } = await renderApp("/lead");
    await fireEvent.press(screen.getByText("Your account"));
    expect(screen.getByText(/Priya and Dev/, HIDDEN_TOO)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign out"));
    expect(getPathname()).toBe("/sign-in");
    expect(screen.getByText("Sign in")).toBeOnTheScreen();
    expect(screen.queryByText(/Priya and Dev/, HIDDEN_TOO)).toBeNull();
  });

  it("goes there from the only page open too", async () => {
    const { getPathname } = await renderApp("/account");
    await fireEvent.press(screen.getByText("Sign out"));
    expect(getPathname()).toBe("/sign-in");
  });
});
