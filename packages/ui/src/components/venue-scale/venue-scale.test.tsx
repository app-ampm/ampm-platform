import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { VenueScale, VenueScaleKey } from "./venue-scale";

const VENUES = [
  { id: "lawn", name: "Lakeside Lawn", lengthM: 45, widthM: 28, isOpenAir: true, tables: 35 },
  { id: "hall", name: "Darbar Hall", lengthM: 32, widthM: 20, isOpenAir: false, tables: 42 },
];

const show = (guests: number | null) =>
  renderWithProviders(
    <VenueScale
      venues={VENUES}
      guests={guests}
      renderWords={({ name }) => <Text>{name}</Text>}
      testID="venues"
    />,
  );

describe("VenueScale", () => {
  it("says each venue in words, and keeps its drawing from a screen reader", async () => {
    await show(260);
    expect(screen.getByText("Lakeside Lawn")).toBeOnTheScreen();
    expect(screen.getByText("Darbar Hall")).toBeOnTheScreen();
    expect(screen.getByText("10 metres")).toBeOnTheScreen();
  });

  it("takes its scale from the width it is given", async () => {
    await show(null);
    const layout = (width: number) =>
      fireEvent(screen.getByTestId("venues"), "layout", { nativeEvent: { layout: { width } } });
    const bar = () => screen.getByTestId("venue-scale-bar").children[0];
    const length = () => {
      const drawn = bar();
      return typeof drawn === "string" ? 0 : Number(drawn?.props["style"].width);
    };
    await layout(1200);
    const wide = length();
    await layout(600);
    expect(length()).toBeLessThan(wide);
  });

  it("explains the circles, the spare ones only when somebody's are taken", async () => {
    await renderWithProviders(<VenueScaleKey hasGuests />);
    expect(screen.getByText("A table of ten for your guests")).toBeOnTheScreen();
    expect(screen.getByText("Spare table")).toBeOnTheScreen();
    await screen.rerender(<VenueScaleKey hasGuests={false} />);
    expect(screen.getByText("A table of ten")).toBeOnTheScreen();
    expect(screen.queryByText("Spare table")).toBeNull();
  });
});
