import type * as ReactModule from "react";
import { useState } from "react";
import { Text, TextInput } from "react-native";

import { act, classes, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { SignInLayout } from "./sign-in-layout";
import type { SignInAudience } from "./sign-in-picture";
import { useSignInLayoutMode } from "./use-sign-in-layout-mode";

// The window's width picks the arrangement: from the photograph's foot below 768, under a band to 1023, beside each other from 1024.
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

/** Resizes the window as a real resize does: only the components that read it re-render. */
async function resizeTo(width: number) {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

const className = (testID: string) =>
  classes(screen.getByTestId(testID, { includeHiddenElements: true }).props.className);

function Mode() {
  return <Text>{`mode ${useSignInLayoutMode()}`}</Text>;
}

/** A form slot that keeps what was typed in its own state, as the sign-in forms do. */
function Field() {
  const [value, setValue] = useState("");
  return <TextInput accessibilityLabel="Mobile number" value={value} onChangeText={setValue} />;
}

const WELCOME = { title: "Your wedding, in one place", text: "Hotels, designs, guests." };

const renderLayout = (audience: SignInAudience, welcome?: typeof WELCOME) =>
  renderWithProviders(
    <SignInLayout
      testID="sign-in"
      audience={audience}
      welcome={welcome}
      title="Welcome back"
      subtitle="Type the mobile number AMPM has for you."
      above={<Text>Step 2 of 3</Text>}
      aside={<Mode />}
    >
      <Field />
    </SignInLayout>,
  );

const pictures = () =>
  within(screen.getByTestId("sign-in-picture", { includeHiddenElements: true }))
    .queryAllByTestId(/^photo-(?!fade)/, { includeHiddenElements: true })
    .map((node) => String(node.props.testID).replace("photo-", ""));

describe("SignInLayout", () => {
  it("stands the picture beside the form from 1024, both as tall as the window", async () => {
    mockWindow.width = 1440;
    await renderLayout("client");
    expect(className("sign-in-frame")).toContain("flex-row");
    expect(screen.getByTestId("sign-in-frame").props.style).toEqual({ minHeight: 900 });
    expect(className("sign-in-form")).toEqual(
      expect.arrayContaining(["flex-1", "items-center", "justify-center"]),
    );
    expect(className("sign-in-column")).toContain("max-w-form");
    expect(screen.getByText("mode split")).toBeOnTheScreen();
    // The screen's own gutters give way: the picture runs to the edges.
    expect(className("sign-in-content")).toEqual(expect.arrayContaining(["p-0", "lg:px-0"]));
  });

  it("runs the picture across the top from 768 to 1023", async () => {
    mockWindow.width = 900;
    await renderLayout("client");
    expect(className("sign-in-frame")).toContain("flex-col");
    expect(className("sign-in-picture")).toContain("h-72");
    expect(className("sign-in-form")).not.toContain("on-ivory");
    expect(screen.getByText("mode band")).toBeOnTheScreen();
  });

  it("stands the form under the photograph on a phone, and on its dark foot in the welcome", async () => {
    mockWindow.width = 390;
    const { unmount } = await renderLayout("client");
    expect(className("sign-in-form")).toEqual(expect.arrayContaining(["grow", "px-5"]));
    expect(className("sign-in-picture")).toContain("h-64");
    await unmount();
    await renderLayout("client", WELCOME);
    expect(className("sign-in-form")).toEqual(expect.arrayContaining(["justify-end", "pt-56"]));
    expect(className("sign-in-picture")).toContain("absolute");
    // What AMPM is stands on a desk's photograph alone.
    expect(screen.queryByText(WELCOME.title)).toBeNull();
    await resizeTo(1440);
    expect(screen.getByText(WELCOME.title)).toBeOnTheScreen();
  });

  it.each([
    [390, "client", ["arches"]],
    [1440, "client", ["arches"]],
    [390, "team", ["pavilion2"]],
    [1440, "team", ["pavilion2"]],
  ] as const)("shows at %i, for the %s, %j", async (width, audience, expected) => {
    mockWindow.width = width;
    await renderLayout(audience);
    expect(pictures()).toEqual(expected);
  });

  it.each([
    [390, ["pavilion2"]],
    [1440, ["pavilion"]],
  ] as const)("welcomes at %i with %j", async (width, expected) => {
    mockWindow.width = width;
    await renderLayout("client", WELCOME);
    expect(pictures()).toEqual(expected);
  });

  it("reads the title as the page's heading, with the steps over it and the line under it", async () => {
    mockWindow.width = 390;
    await renderLayout("team");
    const column = within(screen.getByTestId("sign-in-column"));
    expect(column.getByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
    expect(column.getByText("Step 2 of 3")).toBeOnTheScreen();
    expect(column.getByText("Type the mobile number AMPM has for you.")).toBeOnTheScreen();
    expect(within(screen.getByTestId("sign-in-aside")).getByText("mode phone")).toBeOnTheScreen();
  });

  it("keeps what the form holds when the window crosses 768 and 1024", async () => {
    mockWindow.width = 900;
    await renderLayout("client");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "98765 43210");

    // A tablet turning to landscape, then a window narrowed to a phone's width, then back.
    for (const [width, direction] of [
      [1180, "flex-row"],
      [390, "flex-col"],
      [900, "flex-col"],
    ] as const) {
      await resizeTo(width);
      expect(className("sign-in-frame")).toContain(direction);
      expect(screen.getByLabelText("Mobile number").props.value).toBe("98765 43210");
    }
  });
});
