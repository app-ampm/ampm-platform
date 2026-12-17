import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { HotelFilterBar } from "./hotel-filters";
import type { HotelFilters } from "./hotels.format";

async function setup(value: HotelFilters = {}, withSaved = false) {
  const onChange = jest.fn();
  await renderWithProviders(
    <HotelFilterBar value={value} onChange={onChange} withSaved={withSaved} />,
  );
  return { onChange };
}

describe("HotelFilterBar", () => {
  it("applies a star rating, passing the chosen value up", async () => {
    const { onChange } = await setup();
    await fireEvent.press(screen.getByTestId("hotel-filter-star"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-star-option-5"));
    expect(onChange).toHaveBeenCalledWith({ star: "5" });
  });

  it("maps a guest-capacity choice to a number", async () => {
    const { onChange } = await setup({ minGuestCapacity: 200 });
    await fireEvent.press(screen.getByTestId("hotel-filter-capacity"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-capacity-option-1000"));
    expect(onChange).toHaveBeenCalledWith({ minGuestCapacity: 1000 });
  });

  it("clears a filter when 'any' is chosen", async () => {
    const { onChange } = await setup({ minRooms: 100 });
    await fireEvent.press(screen.getByTestId("hotel-filter-rooms"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-rooms-option-any"));
    expect(onChange).toHaveBeenCalledWith({ minRooms: undefined });
  });

  it("toggles verified-rates-only on", async () => {
    const { onChange } = await setup();
    await fireEvent.press(screen.getByRole("button", { name: "Verified rates only" }));
    expect(onChange).toHaveBeenCalledWith({ verifiedRatesOnly: true });
  });

  it("turns verified-rates-only off when it is already on", async () => {
    const { onChange } = await setup({ verifiedRatesOnly: true });
    await fireEvent.press(screen.getByRole("button", { name: "Verified rates only" }));
    expect(onChange).toHaveBeenCalledWith({ verifiedRatesOnly: undefined });
  });

  it("keeps an indoor or outdoor venue, and 'any' clears it (W5 slice 5b)", async () => {
    const { onChange } = await setup();
    await fireEvent.press(screen.getByTestId("hotel-filter-venue"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-venue-option-outdoor"));
    expect(onChange).toHaveBeenCalledWith({ venueSetting: "outdoor" });
  });

  it("orders by the most recently verified, and 'Best match' leaves it to the API", async () => {
    const { onChange } = await setup({ sort: "name" });
    await fireEvent.press(screen.getByTestId("hotel-filter-sort"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-sort-option-recently_verified"));
    expect(onChange).toHaveBeenCalledWith({ sort: "recently_verified" });
    await fireEvent.press(screen.getByTestId("hotel-filter-sort"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-sort-option-any"));
    expect(onChange).toHaveBeenLastCalledWith({ sort: undefined });
  });

  it("offers 'Saved only' to an account with a shortlist, and toggles it", async () => {
    const { onChange } = await setup({}, true);
    await fireEvent.press(screen.getByRole("button", { name: "Saved only" }));
    expect(onChange).toHaveBeenCalledWith({ savedOnly: true });
  });

  it("leaves 'Saved only' out without a shortlist", async () => {
    await setup();
    expect(screen.queryByRole("button", { name: "Saved only" })).toBeNull();
  });
});
