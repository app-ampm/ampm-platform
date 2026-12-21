import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { HotelFilterSheet, type HotelFilterSheetProps } from "./hotel-filter-sheet";
import type { HotelFilters } from "./hotels.format";
import { JAIPUR, UDAIPUR } from "./hotels.test-utils";

const BASICS = {
  places: [
    { ...UDAIPUR, hotelCount: 5 },
    { ...JAIPUR, hotelCount: 1 },
  ],
  guests: 160,
};

async function setup(filters: HotelFilters = {}, props: Partial<HotelFilterSheetProps> = {}) {
  const onChange = jest.fn();
  const onClose = jest.fn();
  await renderWithProviders(
    <HotelFilterSheet
      open
      onClose={onClose}
      choices={{ place: "any", name: "", filters }}
      onChange={onChange}
      doneLabel="Show 14 hotels"
      {...props}
    />,
  );
  return { onChange, onClose };
}

const isOffered = (label: string) => screen.queryByText(label) !== null;

describe("HotelFilterSheet", () => {
  it("asks each question with its choices in full, 'any' on to begin with", async () => {
    await setup();
    for (const label of ["Star rating", "Hotel size", "Venue", "Order"])
      expect(isOffered(label)).toBe(true);
    expect(screen.getByRole("button", { name: "100+ rooms" })).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-filter-star-option-any")).toBeSelected();
    expect(screen.getByTestId("hotel-filter-star-option-5")).not.toBeSelected();
  });

  it("applies a choice as it is made, keeping the others", async () => {
    const { onChange } = await setup({ star: "4", verifiedRatesOnly: true });
    await fireEvent.press(screen.getByTestId("hotel-filter-rooms-option-100"));
    expect(onChange).toHaveBeenCalledWith({
      filters: { star: "4", verifiedRatesOnly: true, minRooms: 100 },
    });
  });

  it("clears its own questions and keeps what the chips hold", async () => {
    const { onChange } = await setup({ star: "5", sort: "name", verifiedRatesOnly: true });
    await fireEvent.press(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith({ filters: { verifiedRatesOnly: true } });
  });

  it("offers no Clear with nothing of its own set, and closes over what the search found", async () => {
    const { onClose } = await setup({ verifiedRatesOnly: true });
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Show 14 hotels" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("is not there until it is opened", async () => {
    await setup({}, { open: false });
    expect(isOffered("Star rating")).toBe(false);
  });
});

describe("HotelFilterSheet on a phone, which has no search bar", () => {
  it("also asks for the hotel's name, the place and the guests", async () => {
    const { onChange } = await setup({ star: "5" }, { basics: BASICS });
    await fireEvent.changeText(screen.getByLabelText("Hotel’s name"), "Lake");
    expect(onChange).toHaveBeenCalledWith({ name: "Lake" });
    await fireEvent.press(screen.getByTestId(`hotel-search-place-option-${JAIPUR.id}`));
    expect(onChange).toHaveBeenCalledWith({ place: JAIPUR.id });
    // The number the client told AMPM is one of the choices.
    await fireEvent.press(screen.getByRole("button", { name: "About 160" }));
    expect(onChange).toHaveBeenCalledWith({ filters: { star: "5", minGuestCapacity: 160 } });
  });

  it("leaves them to the search bar at a desk", async () => {
    await setup();
    expect(screen.queryByLabelText("Hotel’s name")).toBeNull();
    expect(isOffered("Place")).toBe(false);
    expect(isOffered("Guests")).toBe(false);
  });

  it("asks for no place when there is only one", async () => {
    await setup({}, { basics: { ...BASICS, places: BASICS.places.slice(0, 1) } });
    expect(isOffered("Place")).toBe(false);
    expect(isOffered("Guests")).toBe(true);
  });

  it("clears the guests too", async () => {
    const { onChange } = await setup({ minGuestCapacity: 160 }, { basics: BASICS });
    const sheet = within(screen.getByTestId("hotel-filter-sheet"));
    await fireEvent.press(sheet.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith({ filters: {} });
  });
});
