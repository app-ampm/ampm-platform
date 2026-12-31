import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { HotelFilterChips, type HotelFilterChipsProps } from "./hotel-filter-chips";
import type { HotelFilters } from "./hotels.format";

async function setup(props: Partial<HotelFilterChipsProps> = {}) {
  const onChange = jest.fn();
  await renderWithProviders(<HotelFilterChips filters={{}} onChange={onChange} {...props} />);
  return onChange;
}

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("HotelFilterChips", () => {
  it.each<[string, HotelFilters]>([
    ["Rates checked", { verifiedRatesOnly: true }],
    ["Outdoor venue", { venueSetting: "outdoor" }],
    ["Indoor venue", { venueSetting: "indoor" }],
    ["5-star", { star: "5" }],
    ["100+ rooms", { minRooms: 100 }],
  ])("switches '%s' on and off, keeping the other filters", async (label, on) => {
    const held = { sort: "name" } as const;
    const onChange = await setup({ filters: held });
    expect(screen.getByRole("button", { name: label })).not.toBeSelected();
    await press(label);
    expect(onChange).toHaveBeenCalledWith({ ...held, ...on });
    await screen.unmount();

    const onChangeBack = await setup({ filters: { ...held, ...on } });
    expect(screen.getByRole("button", { name: label })).toBeSelected();
    await press(label);
    const [key] = Object.keys(on);
    expect(onChangeBack).toHaveBeenCalledWith({ ...held, [String(key)]: undefined });
  });

  it("is one named group, with the page's own chips after it", async () => {
    await setup({ children: <Text>Compare</Text> });
    expect(screen.getByLabelText("Search filters")).toBeOnTheScreen();
    expect(screen.getByText("Compare")).toBeOnTheScreen();
  });
});
