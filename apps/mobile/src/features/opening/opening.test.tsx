import { act, render, screen } from "@testing-library/react-native";
import type * as ReactNative from "react-native";

import { Opening } from "./opening";
import { openingForThisStart } from "./opening-start";
import { SHORT, type Timeline } from "./timeline";

// Reanimated has no UI thread under Jest: what each moment looks like is in timeline.test.ts, and when
// the opening plays in opening-start.test.ts.
jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => false }));
jest.mock("./opening-start", () => ({ openingForThisStart: jest.fn() }));

const mockShown = jest.fn((_props: { line: Timeline; onDone: () => void }) => undefined);
jest.mock("./opening-animation", () => {
  const { Text } = jest.requireActual<typeof ReactNative>("react-native");
  return {
    OpeningAnimation: (props: { line: Timeline; onDone: () => void }) => {
      mockShown(props);
      return <Text>opening</Text>;
    },
  };
});

const forThisStart = jest.mocked(openingForThisStart);

describe("Opening", () => {
  it("covers the app until the doors have opened, then goes", async () => {
    forThisStart.mockReturnValue(SHORT);
    await render(<Opening />);
    expect(screen.getByText("opening")).toBeOnTheScreen();
    expect(mockShown.mock.lastCall?.[0].line).toBe(SHORT);
    await act(async () => mockShown.mock.lastCall?.[0].onDone());
    expect(screen.toJSON()).toBeNull();
  });

  it("shows the app straight away when there is no opening to play", async () => {
    forThisStart.mockReturnValue(null);
    await render(<Opening />);
    expect(screen.toJSON()).toBeNull();
  });
});
