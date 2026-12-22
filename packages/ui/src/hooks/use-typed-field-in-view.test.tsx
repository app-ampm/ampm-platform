import { Platform, ScrollView, Text, TextInput } from "react-native";

import { mockFrames, nextFrame } from "../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../test/render";
import {
  coveredBy,
  scrollToFollow,
  scrollToReveal,
  useTypedFieldInView,
} from "./use-typed-field-in-view";

describe("scrollToReveal", () => {
  const view = { offset: 100, viewport: 300 };

  it("leaves a box alone that shows, with 16 under it", () => {
    expect(scrollToReveal({ y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToReveal({ y: 288, height: 96 }, view)).toBeNull();
  });

  it("brings a box from below the fold just above it, 16 clear", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, view)).toBe(500 + 96 + 16 - 300);
  });

  it("shows a box taller than the room from its top, and leaves one that is being read further down", () => {
    expect(scrollToReveal({ y: 300, height: 900 }, view)).toBe(284);
    expect(scrollToReveal({ y: 50, height: 900 }, view)).toBeNull();
  });

  it("does nothing before the list is measured", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, { offset: 0, viewport: 0 })).toBeNull();
  });
});

describe("scrollToFollow", () => {
  const view = { offset: 100, viewport: 300 };

  it("follows a box that showed to its foot, even with nothing under it", () => {
    const before = { y: 304, height: 96 };
    expect(scrollToFollow({ y: 304, height: 120 }, before, view)).toBe(304 + 120 + 16 - 300);
  });

  it("follows a box whose last line showed, with only the space under that line out of view", () => {
    const before = { y: 100, height: 312 };
    expect(scrollToFollow({ y: 100, height: 336 }, before, view)).toBe(100 + 336 + 16 - 300);
  });

  it("stays where it is for a box that went on out of view, or that still fits", () => {
    expect(scrollToFollow({ y: 200, height: 324 }, { y: 200, height: 300 }, view)).toBeNull();
    expect(scrollToFollow({ y: 200, height: 120 }, { y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToFollow({ y: 304, height: 120 }, null, view)).toBeNull();
  });
});

describe("coveredBy", () => {
  it("is what stands of the list below the keyboard's top", () => {
    const keyboard = { screenX: 0, screenY: 508, width: 390, height: 336 };
    expect(coveredBy(keyboard, 747)).toBe(239);
    expect(coveredBy(keyboard, 480)).toBe(0);
  });

  it("is nothing once it has gone, told as at the window's foot or, with cross-fades, as nowhere", () => {
    expect(coveredBy({ screenX: 0, screenY: 844, width: 390, height: 336 }, 747)).toBe(0);
    expect(coveredBy({ screenX: 0, screenY: 0, width: 0, height: 0 }, 747)).toBe(0);
  });
});

/** Where the box being typed in stands in the content, as the phone would measure it. */
let box = { y: 400, height: 96 };
const scrollTo = jest.fn();

function Form() {
  const { scroll, ...list } = useTypedFieldInView();
  return (
    <ScrollView
      ref={(view) => {
        scroll.current = view && Object.assign(view, { scrollTo, getInnerViewRef: () => view });
      }}
      testID="list"
      {...list}
    >
      <Text>Description</Text>
    </ScrollView>
  );
}

const list = () => screen.getByTestId("list");
const layOut = (height: number) =>
  fireEvent(list(), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 350, height } } });
const grow = (height: number) => fireEvent(list(), "contentSizeChange", 350, height);
const scrolledTo = (y: number) =>
  fireEvent(list(), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });

const stopPropagation = jest.fn();
const tapBox = async () => {
  await fireEvent(list(), "focus", { stopPropagation });
  await nextFrame();
};
/** The keyboard comes and leaves the list 300 of its 600. */
const shorten = async () => {
  await layOut(300);
  await nextFrame();
};

async function openForm() {
  await renderWithProviders(<Form />);
  await grow(1000);
  await layOut(600);
  await tapBox();
}

describe("useTypedFieldInView", () => {
  beforeEach(() => {
    box = { y: 400, height: 96 };
    scrollTo.mockClear();
    stopPropagation.mockClear();
    mockFrames();
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout: (_in: unknown, done: (...at: number[]) => void) =>
        done(0, box.y, 350, box.height),
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
  });
  afterEach(() => jest.restoreAllMocks());

  it("brings the box back as the keyboard makes the list shorter", async () => {
    await openForm();
    expect(scrollTo).not.toHaveBeenCalled();
    await shorten();
    expect(scrollTo).toHaveBeenCalledWith({ y: 400 + 96 + 16 - 300, animated: true });
  });

  it("brings the next box up when the keyboard is there already", async () => {
    await openForm();
    await shorten();
    await scrolledTo(212);
    scrollTo.mockClear();
    box = { y: 520, height: 96 };
    await tapBox();
    expect(scrollTo).toHaveBeenCalledWith({ y: 520 + 96 + 16 - 300, animated: true });
  });

  it("follows the last line as a box of several lines grows", async () => {
    await openForm();
    await shorten();
    await scrolledTo(212);
    scrollTo.mockClear();
    box = { y: 400, height: 120 };
    await grow(1024);
    expect(scrollTo).toHaveBeenCalledWith({ y: 400 + 120 + 16 - 300, animated: false });
  });

  it("leaves whoever writes higher up in a long box where they are", async () => {
    box = { y: 100, height: 700 };
    await openForm();
    await shorten();
    await scrolledTo(150);
    scrollTo.mockClear();
    box = { y: 100, height: 724 };
    await grow(1024);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("takes the box for itself, and leaves alone one that was tapped outside it", async () => {
    await openForm();
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    const measureLayout = jest.fn();
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout,
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
    await shorten();
    await grow(1100);
    expect(measureLayout).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("moves nothing when the keyboard goes, or when nothing is being typed in", async () => {
    await openForm();
    await shorten();
    scrollTo.mockClear();
    await layOut(600);
    await nextFrame();
    expect(scrollTo).not.toHaveBeenCalled();
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue(null as never);
    await shorten();
    await grow(1100);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each(["android", "web"] as const)("leaves it to %s, which does it by itself", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    const askForBox = jest.spyOn(TextInput.State, "currentlyFocusedInput");
    await openForm();
    await shorten();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(stopPropagation).not.toHaveBeenCalled();
    // A browser's TextInput has no such function: asking throws, each time a pop-up opens.
    expect(askForBox).not.toHaveBeenCalled();
  });
});
