import type { ReactNode } from "react";

import { Button } from "../components/button";
import { Card } from "../components/card";
import { ChatComposer } from "../components/chat";
import { Garland } from "../components/garland";
import { Input } from "../components/input";
import { ListItem } from "../components/list-item";
import { StateView } from "../components/state-view";
import { Text } from "../components/text";
import { ToastProvider, useToast } from "../components/toast";
import { classes, fireEvent, render, renderWithProviders, screen } from "../test/render";
import { PageGround, useGround } from "./ground";
import type { Ground } from "./ground.types";
import { ThemeProvider } from "./theme-provider";

const classesOf = (testID: string) => classes(screen.getByTestId(testID).props.className);

function Named() {
  return <Text>{`on ${useGround()}`}</Text>;
}

/** Whether the words stand in a light page's colours: the scope is on something round them. */
function isInDayScope(words: string): boolean {
  let around = screen.getByText(words).parent;
  while (around && !classes(around.props.className).includes("on-day")) around = around.parent;
  return around !== null;
}

function Saver() {
  const toast = useToast();
  return <Button onPress={() => toast.show({ title: "Saved", durationMs: 0 })}>Save</Button>;
}

const onGround = (ground: Ground, children: ReactNode) =>
  renderWithProviders(<PageGround ground={ground}>{children}</PageGround>);

describe("PageGround", () => {
  it("is night until something says otherwise", async () => {
    await renderWithProviders(<Named />);
    expect(screen.getByText("on night")).toBeOnTheScreen();
  });

  it.each([
    { ground: "night", hasScope: false },
    { ground: "day", hasScope: true },
  ] as const)("tells the parts it is $ground", async ({ ground, hasScope }) => {
    await onGround(ground, <Named />);
    expect(screen.getByText(`on ${ground}`)).toBeOnTheScreen();
    expect(isInDayScope(`on ${ground}`)).toBe(hasScope);
  });
});

describe("the parts on the light ground", () => {
  it("takes a page's own card and row with it, and leaves paper as it is", async () => {
    await onGround(
      "day",
      <>
        <Card testID="card" />
        <Card tone="paper" testID="paper" />
        <ListItem title="Raj Niwas Palace" testID="row" />
      </>,
    );
    expect(classesOf("card")).toEqual(expect.arrayContaining(["on-day", "bg-surface-elevated"]));
    expect(classesOf("card")).not.toContain("on-night");
    expect(classesOf("paper")).toContain("on-paper");
    expect(classesOf("row")).not.toContain("on-night");
  });

  // Paper beside a card of the page is one light tone beside another: the chosen one has a line too.
  it("rings the chosen card on day alone", async () => {
    const chosen = <Card tone="paper" selected testID="chosen" />;
    await onGround("day", chosen);
    expect(classesOf("chosen")).toEqual(expect.arrayContaining(["border-2", "border-accent"]));
    await onGround("night", <Card tone="paper" selected testID="at-night" />);
    expect(classesOf("at-night").filter((name) => name.startsWith("border"))).toEqual([]);
  });

  it("draws the page's own button and its search white with a line", async () => {
    await onGround(
      "day",
      <>
        <Button variant="night" testID="button">
          New lead
        </Button>
        <Input label="Search hotels" leadingIcon="search" testID="search" />
      </>,
    );
    expect(classesOf("button")).toEqual(
      expect.arrayContaining(["on-day", "bg-field", "border-subtle"]),
    );
    const pill = classes(screen.getByTestId("search").parent?.props.className);
    expect(pill).toEqual(expect.arrayContaining(["bg-field", "border-field-line"]));
  });

  it.each([
    { ground: "night", keyboard: undefined },
    { ground: "day", keyboard: "light" },
  ] as const)("types with the $ground page's keyboard", async ({ ground, keyboard }) => {
    await onGround(
      ground,
      <>
        <Input label="Name" />
        <ChatComposer value="" onChangeText={jest.fn()} onSend={jest.fn()} label="Answer" />
      </>,
    );
    expect(screen.getByLabelText("Name").props.keyboardAppearance).toBe(keyboard);
    expect(screen.getByLabelText("Answer").props.keyboardAppearance).toBe(keyboard);
  });

  it("gives an empty page's button midnight, which stands out there", async () => {
    await onGround(
      "day",
      <StateView title="Nothing here" action={{ label: "Try", onPress: jest.fn() }} />,
    );
    expect(classes(screen.getByRole("button", { name: "Try" }).props.className)).toEqual(
      expect.arrayContaining(["on-night", "bg-surface"]),
    );
  });

  it("draws a string of flowers, those still to come in the light page's own", async () => {
    await onGround("day", <Garland steps={5} done={2} />);
    expect(screen.getByRole("image", { name: "2 of 5 done" })).toBeOnTheScreen();
  });

  it("shows a message midnight over light pages, where paper would be lost", async () => {
    await render(
      <ThemeProvider>
        <ToastProvider ground="day">
          <Saver />
        </ToastProvider>
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    const panel = classes(screen.getByTestId(/^toast-\d+-panel$/).props.className);
    expect(panel).toContain("on-night");
    expect(panel).not.toContain("on-paper");
  });
});
