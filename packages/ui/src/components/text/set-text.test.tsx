import { StyleSheet } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { roomForLetters, SetText } from "./set-text.ios";

const TITLE = { fontFamily: "CormorantGaramond-Medium", fontSize: 60, lineHeight: 60 };

describe("SetText on an iPhone or iPad", () => {
  // iOS takes what a tight line lacks off the top: "Two functions" lost the heads of its letters.
  it("gives a headline set tighter than its face room above, and takes it back below", async () => {
    await renderWithProviders(<SetText style={TITLE}>Two functions</SetText>);
    const { paddingTop, marginBottom } = StyleSheet.flatten(
      screen.getByText("Two functions").props.style,
    );
    // Half of what the face's own line (72.66) has more than the one it is given.
    expect(paddingTop).toBeCloseTo(6.33);
    expect(marginBottom).toBeCloseTo(-6.33);
  });

  it("adds to the room a headline has already", () => {
    const room = roomForLetters({ ...TITLE, paddingVertical: 4, marginBottom: 10 }, 1);
    expect(room?.paddingTop).toBeCloseTo(10.33);
    expect(room?.marginBottom).toBeCloseTo(3.67);
  });

  it("grows with the reader's letters, up to the largest the headline takes", () => {
    expect(roomForLetters(TITLE, 1.3)?.paddingTop).toBeCloseTo(8.229);
  });

  it("leaves everything else as it is", async () => {
    await renderWithProviders(<SetText style={{ fontSize: 16, lineHeight: 25 }}>Read</SetText>);
    expect(screen.getByText("Read").props.style).toEqual({ fontSize: 16, lineHeight: 25 });
    expect(roomForLetters({ ...TITLE, lineHeight: 80 }, 1)).toBeUndefined();
    expect(roomForLetters({ ...TITLE, fontFamily: "Manrope-Regular" }, 1)).toBeUndefined();
  });
});
