import { useState } from "react";
import { Pressable, Text } from "react-native";

import { act, fireEvent, render, screen } from "../test/render";
import { splitArea } from "./split-area";

/* A part of the app a browser fetches by itself (D-349): asked for once, drawn at once when it is there. */

function Leads({ view }: { readonly view: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Pressable onPress={() => setIsOpen(true)}>
      <Text>{isOpen ? "Priya and Dev" : `Leads, ${view}`}</Text>
    </Pressable>
  );
}
const SCREENS = { Leads, Budget: () => <Text>The budget</Text> };

/** An area whose file arrives, or doesn't, when the test says so. */
function areaOnItsWay() {
  let arrive = (_screens: typeof SCREENS): void => undefined;
  let fail = (_error: Error): void => undefined;
  const load = jest.fn(
    () =>
      new Promise<typeof SCREENS>((resolve, reject) => {
        arrive = resolve;
        fail = reject;
      }),
  );
  return {
    load,
    area: splitArea(load),
    arrive: () => act(async () => arrive(SCREENS)),
    fail: () => act(async () => fail(new Error("Loading module team-screens failed"))),
  };
}

describe("a part of the app that is fetched by itself", () => {
  it("is asked for by its first page, which draws it with its own props once it comes", async () => {
    const { area, load, arrive } = areaOnItsWay();
    const LeadsScreen = area.screen("Leads");
    expect(load).not.toHaveBeenCalled();
    await render(<LeadsScreen view="mine" />);
    expect(load).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Opening AMPM…")).toBeOnTheScreen();
    await arrive();
    expect(screen.getByText("Leads, mine")).toBeOnTheScreen();
    expect(screen.queryByText("Opening AMPM…")).toBeNull();
  });

  it("draws every page after that in the same pass, and is never asked for again", async () => {
    const { area, load, arrive } = areaOnItsWay();
    area.preload();
    area.preload();
    await arrive();
    const BudgetScreen = area.screen("Budget");
    await render(<BudgetScreen />);
    expect(screen.getByText("The budget")).toBeOnTheScreen();
    expect(screen.queryByTestId("start-loading")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps what a page holds when its props change", async () => {
    const { area, arrive } = areaOnItsWay();
    area.preload();
    await arrive();
    const LeadsScreen = area.screen("Leads");
    const { rerender } = await render(<LeadsScreen view="mine" />);
    await fireEvent.press(screen.getByText("Leads, mine"));
    await rerender(<LeadsScreen view="all" />);
    expect(screen.getByText("Priya and Dev")).toBeOnTheScreen();
  });

  it("leaves the place of a menu empty until it comes, and draws it there", async () => {
    const { area, arrive } = areaOnItsWay();
    const Menu = area.piece("Leads");
    jest.useFakeTimers();
    await render(<Menu view="menu" />);
    await act(async () => jest.advanceTimersByTime(5000));
    jest.useRealTimers();
    expect(screen.toJSON()).toBeNull();
    await arrive();
    expect(screen.getByText("Leads, menu")).toBeOnTheScreen();
  });

  it("is asked for again by its page when fetching it ahead went wrong", async () => {
    const { area, load, arrive, fail } = areaOnItsWay();
    void area.preload();
    await fail();
    const LeadsScreen = area.screen("Leads");
    await render(<LeadsScreen view="mine" />);
    expect(screen.queryByText("This page didn’t load")).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
    await arrive();
    expect(screen.getByText("Leads, mine")).toBeOnTheScreen();
  });

  it("says so when it can't be had, and opens the page again with a fresh copy", async () => {
    const reload = jest.fn();
    jest.replaceProperty(globalThis, "window", { location: { reload } } as never);
    const { area, fail } = areaOnItsWay();
    const LeadsScreen = area.screen("Leads");
    await render(<LeadsScreen view="mine" />);
    await fail();
    expect(screen.getByText("This page didn’t load")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Open it again" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
