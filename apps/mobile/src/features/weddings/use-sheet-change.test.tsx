import { useState } from "react";

import { useMutation } from "@tanstack/react-query";

import { Button } from "@ampm/ui";

import { ok, renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { useSheetChange, WAITS_FOR_SIGNAL } from "./use-sheet-change";

interface TakeProps {
  /** The press takes the button away, as taking a request does once the list is read again. */
  readonly onStart: () => void;
  readonly onSaved: () => void;
  readonly answer: Promise<unknown>;
}

function Take({ onStart, onSaved, answer }: TakeProps) {
  const change = useSheetChange(onSaved);
  const take = useMutation({ mutationFn: (_id: string) => answer });
  const press = (): void => {
    change(take, "one", (name) => ({ title: `${String(name)} is yours`, tone: "success" }));
    onStart();
  };
  return <Button onPress={press}>Take it</Button>;
}

function Row(props: Omit<TakeProps, "onStart">) {
  const [isThere, setIsThere] = useState(true);
  return isThere ? <Take {...props} onStart={() => setIsThere(false)} /> : null;
}

async function press(answer: Promise<unknown>) {
  const onSaved = jest.fn();
  await renderWithApi(<Row answer={answer} onSaved={onSaved} />, () => Promise.resolve(ok(null)));
  await fireEvent.press(screen.getByRole("button", { name: "Take it" }));
  expect(screen.queryByRole("button", { name: "Take it" })).toBeNull();
  return onSaved;
}

describe("useSheetChange, once what was pressed is gone (D-321)", () => {
  it("still says it was saved", async () => {
    const onSaved = await press(Promise.resolve("The parking"));
    expect(await screen.findByText("The parking is yours")).toBeOnTheScreen();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("says that it waits, and not that anybody was told, while there is no signal (D-413)", async () => {
    const onSaved = await press(Promise.resolve({ isWaiting: true }));
    expect(await screen.findByText(WAITS_FOR_SIGNAL.title)).toBeOnTheScreen();
    expect(screen.queryByText(/is yours/)).toBeNull();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("still says why it was not", async () => {
    const onSaved = await press(Promise.reject(new Error("offline")));
    expect(await screen.findByText("That didn’t go through. Try again.")).toBeOnTheScreen();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
