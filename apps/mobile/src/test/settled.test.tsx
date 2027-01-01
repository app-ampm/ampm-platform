import { notifyManager, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { renderWithApi, pendingFetch } from "./api";
import { fireEvent, screen, waitFor, within } from "./render";

/* What a test waits for is handed over once the page has come to rest, on a machine where the answers come far apart. */

/** The page hears of each answer this much after it came. */
const HEARD = 25;
/** What comes this late is still away when a test finds the first of the page. */
const LATE = 120;
const after = <T,>(wait: number, answer: T) =>
  new Promise<T>((done) => setTimeout(done, wait, answer));

/** A list, whose row can be pressed once it is known who reads it, and a second list that comes after the first. */
function Page({ rights }: { readonly rights: () => Promise<boolean> }) {
  const [opened, setOpened] = useState(false);
  const list = useQuery({ queryKey: ["list"], queryFn: () => after(1, "Menu") });
  const more = useQuery({ queryKey: ["more"], queryFn: () => after(LATE, "Design") });
  const may = useQuery({ queryKey: ["may"], queryFn: rights });
  const send = useMutation({ mutationFn: () => after(LATE, "Sent") });
  if (!list.data) return null;
  return (
    <View testID="page">
      {may.data ? (
        <Pressable role="link" testID="row" onPress={() => setOpened(true)}>
          <Text>{list.data}</Text>
        </Pressable>
      ) : (
        <View testID="row">
          <Text>{list.data}</Text>
        </View>
      )}
      {more.data ? <Text>{more.data}</Text> : null}
      {opened ? <Text>Opened</Text> : null}
      <Pressable role="button" onPress={() => send.mutate()}>
        <Text>{send.data ?? "Send"}</Text>
      </Pressable>
    </View>
  );
}

const show = (rights = () => after(LATE, true)) =>
  renderWithApi(<Page rights={rights} />, pendingFetch);

beforeEach(() => notifyManager.setScheduler((heard) => setTimeout(heard, HEARD)));
afterEach(() => notifyManager.setScheduler((heard) => setTimeout(heard, 0)));

describe("what a test waits for", () => {
  it("is what stands on the page, not what was there before the reader was known", async () => {
    await show();
    await fireEvent.press(await screen.findByTestId("row"));
    expect(screen.getByText("Opened")).toBeOnTheScreen();
  });

  it("has everything beside it that was on its way", async () => {
    await show();
    const page = within(await screen.findByTestId("page"));
    expect(page.getByText("Design")).toBeOnTheScreen();
    expect(page.getByRole("link")).toBeOnTheScreen();
  });

  it("is there after a condition too", async () => {
    await show();
    await waitFor(() => expect(screen.getByText("Menu")).toBeOnTheScreen());
    expect(screen.getByText("Design")).toBeOnTheScreen();
  });

  it("counts what was sent among it", async () => {
    await show();
    const button = await screen.findByRole("button");
    await fireEvent.press(button);
    expect(await screen.findByRole("button")).toHaveTextContent("Sent");
  });

  it("does not wait for an answer that never comes", async () => {
    await show(() => new Promise<boolean>(() => undefined));
    expect(await screen.findByTestId("row")).toBeOnTheScreen();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
