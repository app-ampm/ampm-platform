import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { DateRangeField } from "../date-range-field";
import { Select } from "../select";
import { ValuePill } from "./value-pill";

const STAGES = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
] as const;

describe("ValuePill", () => {
  it("shows the choice beside its name, is named by both, and opens on press", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <ValuePill label="Stage" value="All" expanded={false} onPress={onPress} />,
    );
    expect(screen.getByText("Stage")).toBeOnTheScreen();
    const pill = screen.getByRole("button", { name: "Stage: All" });
    expect(pill).toBeCollapsed();
    await fireEvent.press(pill);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("looks like the filter chips beside it: a line, and brown with a gold one while it narrows the list", async () => {
    const pill = (isOn: boolean) => (
      <ValuePill label="Stage" value="New" isOn={isOn} expanded={false} onPress={jest.fn()} />
    );
    await renderWithProviders(pill(false));
    expect(screen.getByRole("button").props.className).toContain("border-strong");
    await screen.rerender(pill(true));
    expect(screen.getByRole("button").props.className).toContain("border-brand bg-highlight");
  });

  it("is how a select shows over a list: its options open on a sheet", async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <Select
        look="pill"
        label="Stage"
        value="all"
        options={STAGES}
        onChange={onChange}
        testID="stage"
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Stage: All" }));
    await fireEvent.press(await screen.findByTestId("stage-option-new"));
    expect(onChange).toHaveBeenCalledWith("new");
  });

  it("is how a range of dates shows over a list, said in words", async () => {
    const range = { from: "2027-02-12", to: "2027-02-14" };
    await renderWithProviders(
      <DateRangeField look="pill" label="Wedding" value={range} onChange={jest.fn()} testID="w" />,
    );
    expect(screen.getByTestId("w").props.accessibilityLabel).toMatch(/^Wedding: .* to /);
    await fireEvent.press(screen.getByTestId("w"));
    expect(await screen.findByTestId("w-from")).toBeOnTheScreen();
  });
});
