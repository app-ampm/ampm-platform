import { useRef, type ComponentRef } from "react";
import { Pressable, Text, type View } from "react-native";

import { act, allByRole, renderOnWeb } from "../../test/web";
import { Band } from "./band";
import { Screen } from "./screen";
import { useScrollToPart, type ScrollToPart } from "./scroll-to-part";

const mockMotion = { isReduced: false };
jest.mock("../../hooks/use-reduced-motion", () => ({
  useReducedMotion: () => mockMotion.isReduced,
}));

const scrolled = jest.fn();
beforeAll(() => {
  // jsdom has no scrolling of its own.
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element, options) {
    scrolled(this.getAttribute("data-testid"), options);
  };
});
beforeEach(() => {
  scrolled.mockClear();
  mockMotion.isReduced = false;
});

function RoomsLink({ part }: { readonly part: Parameters<ScrollToPart>[0] }) {
  const scrollTo = useScrollToPart();
  return (
    <Pressable accessibilityRole="button" onPress={() => scrollTo(part)}>
      <Text>Rooms</Text>
    </Pressable>
  );
}

function Page() {
  const rooms = useRef<ComponentRef<typeof View>>(null);
  return (
    <Screen width="bands">
      <RoomsLink part={rooms} />
      <Band ref={rooms} testID="rooms" />
    </Screen>
  );
}

const pressRooms = () => act(() => allByRole(document, "button")[0]?.click());

describe("useScrollToPart in a browser", () => {
  it("brings the part to the top, and the keyboard with it", async () => {
    await renderOnWeb(<Page />);
    await pressRooms();
    expect(scrolled).toHaveBeenCalledWith("rooms", { behavior: "smooth", block: "start" });
    expect(document.activeElement?.getAttribute("data-testid")).toBe("rooms");
    // It takes the focus here and never as a stop of the Tab key.
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
  });

  it("goes there at once for whoever asked for less motion", async () => {
    mockMotion.isReduced = true;
    await renderOnWeb(<Page />);
    await pressRooms();
    expect(scrolled).toHaveBeenCalledWith("rooms", { behavior: "auto", block: "start" });
  });
});
