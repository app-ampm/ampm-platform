import { View } from "react-native";

import { act, render } from "../test/render";
import { useStartPictureGoes, useStartPictureStays } from "./start-picture.web";

/* The picture a browser shows while the app opens (D-351): it goes with the first page, never before and never not. */

const remove = jest.fn();
let frames: (() => void)[] = [];

/** The next frame of the browser. */
const frame = () => act(async () => frames.splice(0).forEach((draw) => draw()));

function App({
  hasStarted,
  isWaiting,
}: {
  readonly hasStarted: boolean;
  readonly isWaiting: string;
}) {
  useStartPictureGoes(hasStarted);
  return isWaiting ? <Waiting key={isWaiting} /> : <View />;
}
function Waiting() {
  useStartPictureStays();
  return null;
}

beforeEach(() => {
  frames = [];
  remove.mockClear();
  Object.assign(globalThis, {
    document: { getElementById: (id: string) => (id === "start-picture" ? { remove } : null) },
    requestAnimationFrame: (draw: () => void) => frames.push(draw),
  });
});
afterAll(() => {
  Reflect.deleteProperty(globalThis, "document");
});

describe("the picture before the first page", () => {
  it("stays until the app has started", async () => {
    const { rerender } = await render(<App hasStarted={false} isWaiting="" />);
    await frame();
    expect(remove).not.toHaveBeenCalled();
    await rerender(<App hasStarted isWaiting="" />);
    await frame();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("stays over one waiting page after another, and goes with the last", async () => {
    const { rerender } = await render(<App hasStarted isWaiting="who is signed in" />);
    await frame();
    await rerender(<App hasStarted isWaiting="the page's own file" />);
    await frame();
    expect(remove).not.toHaveBeenCalled();
    await rerender(<App hasStarted isWaiting="" />);
    await frame();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
