import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Band } from "./band";
import { Screen } from "./screen";
import { useScrollToPart, type ScrollToPart } from "./scroll-to-part";

const classOf = (testID: string) => classes(screen.getByTestId(testID).props.className);

describe("Band", () => {
  it("runs its colour and its rule to the window's edges, and keeps what it holds in the column", async () => {
    await renderWithProviders(
      <Screen width="bands" testID="page">
        <Band testID="rooms" tone="ivory" isRuled columnClassName="py-9">
          <Text testID="words">Rooms</Text>
        </Band>
      </Screen>,
    );
    expect(classOf("page-content")).not.toContain("px-5");
    expect(classOf("rooms")).toEqual(
      expect.arrayContaining(["w-full", "on-paper", "bg-surface", "border-t"]),
    );
    const column = screen.getByTestId("words").parent;
    expect(classes(column?.props["className"])).toEqual(
      expect.arrayContaining(["px-5", "lg:px-10", "max-w-frame", "py-9"]),
    );
  });
});

function PageWithParts() {
  const rooms = useRef<ComponentRef<typeof View>>(null);
  return (
    <Screen width="bands" testID="page">
      <RoomsLink part={rooms} />
      <Band ref={rooms} testID="rooms" />
    </Screen>
  );
}

function RoomsLink({ part }: { readonly part: Parameters<ScrollToPart>[0] }) {
  const scrollTo = useScrollToPart();
  return <Pressable testID="to-rooms" onPress={() => scrollTo(part)} />;
}

type Measured = (x: number, y: number, width: number, height: number) => void;

describe("useScrollToPart", () => {
  it("brings the part to the top of the page", async () => {
    const scrollTo = jest
      .spyOn(ScrollView.prototype, "scrollTo")
      .mockImplementation(() => undefined);
    jest.spyOn(ScrollView.prototype, "getInnerViewRef").mockReturnValue({} as never);
    jest
      .spyOn(View.prototype, "measureLayout")
      .mockImplementation((...args: unknown[]) => (args[1] as Measured)(0, 640, 390, 300));
    await renderWithProviders(<PageWithParts />);
    await fireEvent.press(screen.getByTestId("to-rooms"));
    expect(scrollTo).toHaveBeenCalledWith({ y: 640, animated: true });
    jest.restoreAllMocks();
  });

  it("does nothing outside a page that scrolls", async () => {
    await renderWithProviders(<RoomsLink part={{ current: null }} />);
    await fireEvent.press(screen.getByTestId("to-rooms"));
    expect(screen.getByTestId("to-rooms")).toBeOnTheScreen();
  });
});
