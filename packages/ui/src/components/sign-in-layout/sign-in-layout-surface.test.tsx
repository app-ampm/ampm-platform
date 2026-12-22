import { useState } from "react";
import { Dimensions, TextInput } from "react-native";

import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { drawSurfaces, PEARL } from "../../test/surfaces";
import { SignInLayout } from "./sign-in-layout";

const sizes = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
const turnTo = (width: number, height: number) =>
  act(() => Dimensions.set({ ...sizes, window: { ...sizes.window, width, height } }));

/** A form that keeps what was typed in its own state, as the sign-in forms do. */
function Field() {
  const [value, setValue] = useState("");
  return <TextInput accessibilityLabel="Mobile number" value={value} onChangeText={setValue} />;
}

describe("SignInLayout as a phone draws it", () => {
  beforeEach(drawSurfaces);
  afterEach(async () => {
    jest.restoreAllMocks();
    await act(() => Dimensions.set(sizes));
  });

  it("keeps the form and what was typed when a phone on its side is turned upright", async () => {
    await turnTo(874, 402);
    await renderWithProviders(
      <SignInLayout testID="sign-in" audience="client" title="Welcome back">
        <Field />
      </SignInLayout>,
    );
    const form = screen.getByTestId("sign-in-form");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "98765 43210");

    await turnTo(402, 874);
    expect(screen.getByTestId("sign-in-form")).toHaveStyle({ backgroundColor: PEARL });
    expect(screen.getByLabelText("Mobile number").props.value).toBe("98765 43210");
    expect(screen.getByTestId("sign-in-form") === form).toBe(true);
  });
});
