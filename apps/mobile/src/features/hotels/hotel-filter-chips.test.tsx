import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { HotelFilterChips, type HotelFilterChipsProps } from "./hotel-filter-chips";
import type { HotelFilters } from "./hotels.format";

async function setup(props: Partial<HotelFilterChipsProps> = {}) {
  const onChange = jest.fn();
  await renderWithProviders(
    <HotelFilterChips filters={{}} onChange={onChange} canSave={false} scrolls {...props} />,
  );
  return onChange;
}

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("HotelFilterChips", () => {
  it.each<[string, HotelFilters]>([
    ["Rates checked", { verifiedRatesOnly: true }],
    ["Outdoor venue", { venueSetting: "outdoor" }],
    ["5-star", { star: "5" }],
    ["Saved", { savedOnly: true }],
    ["Holds 1,200+", { minGuestCapacity: 1200 }],
  ])("switches '%s' on and off, keeping the other filters", async (label, on) => {
    const held = { minRooms: 100 };
    const onChange = await setup({ filters: held, canSave: true, guests: 1200 });
    expect(screen.getByRole("button", { name: label })).not.toBeSelected();
    await press(label);
    expect(onChange).toHaveBeenCalledWith({ ...held, ...on });
    await screen.unmount();

    const onChangeBack = await setup({ filters: { ...held, ...on }, canSave: true, guests: 1200 });
    expect(screen.getByRole("button", { name: label })).toBeSelected();
    await press(label);
    const [key] = Object.keys(on);
    expect(onChangeBack).toHaveBeenCalledWith({ ...held, [String(key)]: undefined });
  });

  it("offers 'Saved' only to an account that keeps saved hotels", async () => {
    await setup();
    expect(screen.queryByTestId("hotel-filter-saved")).toBeNull();
  });

  it("offers the guests only where the page passes their number", async () => {
    await setup({ guests: null });
    expect(screen.queryByRole("button", { name: /^Holds/ })).toBeNull();
  });

  it("does not claim another number of guests is the client's own", async () => {
    await setup({ guests: 160, filters: { minGuestCapacity: 300 } });
    expect(screen.getByRole("button", { name: "Holds 160+" })).not.toBeSelected();
  });

  it.each([true, false])(
    "is one named group, with the page's own chips after it",
    async (scrolls) => {
      await setup({ scrolls, children: <Text>Compare</Text> });
      expect(screen.getByLabelText("Search filters")).toBeOnTheScreen();
      expect(screen.getByText("Compare")).toBeOnTheScreen();
    },
  );
});
