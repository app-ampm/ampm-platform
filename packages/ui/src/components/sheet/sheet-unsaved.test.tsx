import { useEffect, useState } from "react";
import { Keyboard, Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Checkbox } from "../checkbox";
import { DateInput } from "../date-input";
import { FilterChip } from "../filter-chip";
import { Input } from "../input";
import { Select } from "../select";
import { Toggle } from "../toggle";
import { Sheet, type SheetProps } from "./sheet";

const HIDDEN_TOO = { includeHiddenElements: true };
const pressOutside = () => fireEvent.press(screen.getByTestId("sheet-scrim", HIDDEN_TOO));
const pressCross = () => fireEvent.press(screen.getByRole("button", { name: "Close" }));
const pressButton = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const question = () => screen.queryByText("Leave without saving?");
const note = () => screen.getByTestId("note");

const PLACES = [
  { value: "udaipur", label: "Udaipur" },
  { value: "jaipur", label: "Jaipur" },
];

/** A form as the app builds one: blank at first, then filled in from the record once it opens. */
function Fields({ saved }: { readonly saved: string }) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [isDemo, setDemo] = useState(false);
  const [isOurs, setOurs] = useState(false);
  const [isLake, setLake] = useState(false);
  const [place, setPlace] = useState("udaipur");
  const [day, setDay] = useState("");
  useEffect(() => setText(saved), [saved]);
  return (
    <>
      <Input label="Note" value={text} onChangeText={setText} testID="note" />
      <Input
        label="Find"
        leadingIcon="search"
        value={search}
        onChangeText={setSearch}
        testID="find"
      />
      <Toggle label="Demo" value={isDemo} onValueChange={setDemo} />
      <Checkbox label="Ours" checked={isOurs} onCheckedChange={setOurs} />
      <FilterChip label="Lake" selected={isLake} onPress={() => setLake(!isLake)} />
      <Select label="Place" value={place} options={PLACES} onChange={setPlace} testID="place" />
      <DateInput
        label="Day"
        value={day}
        onChange={setDay}
        now={new Date(2027, 1, 1)}
        testID="day"
      />
    </>
  );
}

const onClose = jest.fn();

function FormSheet(props: Partial<SheetProps> & { readonly saved?: string }) {
  const { saved = "", ...sheet } = props;
  const [open, setOpen] = useState(true);
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <>
      <Text onPress={() => setOpen(false)}>Saved elsewhere</Text>
      <Text onPress={() => setOpen(true)}>Open again</Text>
      <Sheet open={open} onClose={close} title="Edit note" testID="sheet" {...sheet}>
        <Fields saved={saved} />
      </Sheet>
    </>
  );
}

describe("Sheet with something not saved in it", () => {
  beforeEach(() => onClose.mockClear());

  it("closes at once while nothing has changed, a form filled in from a record included", async () => {
    await renderWithProviders(<FormSheet saved="Facing the lake" />);
    expect(note().props.value).toBe("Facing the lake");
    await pressOutside();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(question()).toBeNull();
  });

  it.each([
    ["a press outside", pressOutside],
    ["the cross", pressCross],
    ["Back or Escape", () => fireEvent(screen.getByTestId("sheet"), "requestClose")],
  ])("asks before %s loses what was typed", async (_way, close) => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    await close();
    expect(onClose).not.toHaveBeenCalled();
    expect(question()).toBeOnTheScreen();
  });

  it("puts the keyboard away as it asks: the question stands where the keyboard was", async () => {
    const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => undefined);
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    expect(dismiss).not.toHaveBeenCalled();
    await pressCross();
    expect(question()).toBeOnTheScreen();
    expect(dismiss).toHaveBeenCalledTimes(1);
    dismiss.mockRestore();
  });

  it("keeps the form as it was for whoever stays", async () => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    await pressOutside();
    await pressButton("Stay here");
    expect(question()).toBeNull();
    expect(note().props.value).toBe("Vegetarian, no onion");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes for whoever leaves, and asks nothing on the next opening", async () => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    await pressOutside();
    await pressButton("Leave it");
    expect(onClose).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText("Open again"));
    expect(question()).toBeNull();
    await pressOutside();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("closes at once when what was typed is taken back", async () => {
    await renderWithProviders(<FormSheet saved="Lake" />);
    await fireEvent.changeText(note(), "Lake view");
    await fireEvent.changeText(note(), "Lake");
    await pressOutside();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("counts no words typed to search a list", async () => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(screen.getByTestId("find"), "Rose Fort");
    await pressOutside();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a switch", () => fireEvent.press(screen.getByRole("switch", { name: "Demo" }))],
    ["a tick", () => fireEvent.press(screen.getByRole("checkbox", { name: "Ours" }))],
    ["a chip", () => fireEvent.press(screen.getByRole("button", { name: "Lake" }))],
    [
      "a choice from a list",
      async () => {
        await fireEvent.press(screen.getByTestId("place"));
        await fireEvent.press(screen.getByRole("radio", { name: "Jaipur" }));
      },
    ],
    [
      "a day from the calendar",
      async () => {
        await fireEvent.press(screen.getByTestId("day-open"));
        await fireEvent.press(screen.getByRole("button", { name: /12 February 2027/ }));
      },
    ],
  ])("asks before it loses %s", async (_what, change) => {
    await renderWithProviders(<FormSheet />);
    await change();
    await pressOutside();
    expect(question()).toBeOnTheScreen();
  });

  it("asks nothing where each choice applies as it is made", async () => {
    await renderWithProviders(<FormSheet asksBeforeClosing={false} />);
    await fireEvent.press(screen.getByRole("switch", { name: "Demo" }));
    await pressOutside();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("drops the question when the form is saved under it", async () => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    await pressOutside();
    await fireEvent.press(screen.getByText("Saved elsewhere", HIDDEN_TOO));
    expect(question()).toBeNull();
    await fireEvent.press(screen.getByText("Open again"));
    expect(question()).toBeNull();
    expect(note()).toBeOnTheScreen();
  });

  it("takes a phone's Back button as staying while it asks", async () => {
    await renderWithProviders(<FormSheet />);
    await fireEvent.changeText(note(), "Vegetarian, no onion");
    await pressOutside();
    await fireEvent(screen.getByTestId("sheet"), "requestClose");
    expect(question()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});
