import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { PinnedPicture, type PinnedPictureProps } from "./pinned-picture";
import { pinCorner, placeAt, sizeInFrame } from "./picture-place";

const PIN = { id: "p1", number: 1, x: 0.25, y: 0.5, label: "Comment 1, Kabir: More lanterns." };
const PLACE = { includeHiddenElements: true };

/** The picture in a frame of 390 by 300: 1500 by 1000 is drawn 390 by 260. */
async function show(props: Partial<PinnedPictureProps> = {}) {
  const onPin = jest.fn();
  await renderWithProviders(
    <PinnedPicture
      source={{ uri: "https://example.com/stage.jpg" }}
      alt="The stage"
      pins={[PIN]}
      onPin={onPin}
      testID="stage"
      {...props}
    />,
  );
  await fireEvent(screen.getByTestId("stage"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 300 } },
  });
  await fireEvent(screen.getByLabelText("The stage"), "load", {
    nativeEvent: {
      cacheType: "none",
      source: { url: "https://example.com/stage.jpg", width: 1500, height: 1000 },
    },
  });
  return { onPin };
}

const touch = (locationX: number, locationY: number, pageY = locationY) => ({
  nativeEvent: { locationX, locationY, pageX: locationX, pageY },
});

describe("a place in a picture", () => {
  it("is a share of the picture as it is drawn, whole", () => {
    expect(sizeInFrame({ width: 390, height: 300 }, { width: 1500, height: 1000 })).toEqual({
      width: 390,
      height: 260,
    });
    expect(sizeInFrame({ width: 390, height: 300 }, { width: 600, height: 1200 })).toEqual({
      width: 150,
      height: 300,
    });
  });

  it("never falls outside it", () => {
    const size = { width: 200, height: 100 };
    expect(placeAt(50, 25, size)).toEqual({ x: 0.25, y: 0.25 });
    expect(placeAt(-3, 104, size)).toEqual({ x: 0, y: 1 });
    expect(placeAt(5, 5, { width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });

  it("turns its pin round where it would leave the picture", () => {
    expect(pinCorner({ x: 0.5, y: 0.5 })).toEqual({ isLeftOf: false, isUnder: false });
    expect(pinCorner({ x: 0.97, y: 0.02 })).toEqual({ isLeftOf: true, isUnder: true });
  });
});

describe("PinnedPicture", () => {
  it("puts each pin on its place, and says what was written there", async () => {
    const { onPin } = await show({ selectedId: "p1" });
    const pin = screen.getByRole("button", { name: PIN.label });
    expect(pin).toHaveStyle({ left: "25%", bottom: "50%" });
    expect(pin).toBeSelected();
    await fireEvent.press(pin);
    expect(onPin).toHaveBeenCalledWith("p1");
  });

  it("says where it was pressed, as a share of the picture", async () => {
    const onPlace = jest.fn();
    await show({ onPlace });
    const places = screen.getByTestId("picture-places", PLACE);
    await fireEvent(places, "responderGrant", touch(195, 65));
    await fireEvent(places, "responderRelease", touch(195, 65));
    expect(onPlace).toHaveBeenCalledWith({ x: 0.5, y: 0.25 });
  });

  it("takes a finger that moved on for a scroll", async () => {
    const onPlace = jest.fn();
    await show({ onPlace });
    const places = screen.getByTestId("picture-places", PLACE);
    await fireEvent(places, "responderGrant", touch(195, 65));
    await fireEvent(places, "responderRelease", touch(195, 65, 130));
    expect(onPlace).not.toHaveBeenCalled();
  });

  it("takes no press where nothing can be added", async () => {
    await show();
    expect(screen.queryByTestId("picture-places", PLACE)).toBeNull();
  });

  it("marks the place a comment is being written about", async () => {
    await show({ onPlace: jest.fn(), placing: { x: 0.1, y: 0.05 } });
    expect(screen.getByTestId("pin-new", PLACE)).toHaveStyle({ left: "10%", top: "5%" });
  });
});
