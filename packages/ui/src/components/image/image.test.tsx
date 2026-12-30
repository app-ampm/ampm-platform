import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Image } from "./image";

const source = { uri: "https://example.com/pavilion.jpg" };

describe("Image", () => {
  it("describes the picture to screen readers", async () => {
    await renderWithProviders(
      <Image source={source} alt="Lakeside pavilion" className="h-20 w-20" testID="photo" />,
    );
    expect(screen.getByLabelText("Lakeside pavilion")).toBeOnTheScreen();
    expect(screen.getByTestId("photo-skeleton", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("hides a decorative image", async () => {
    await renderWithProviders(
      <Image source={source} alt="" className="h-20 w-20" testID="photo" />,
    );
    expect(screen.queryByLabelText("Lakeside pavilion")).toBeNull();
  });

  it("keeps a picture behind a signed link in memory alone, unless told otherwise", async () => {
    const signed = { uri: "https://example.com/storage?key=a&exp=1&sig=abc" };
    await renderWithProviders(
      <>
        <Image source={signed} alt="Theirs" />
        <Image source={signed.uri} alt="Theirs too" />
        <Image source={signed} alt="Not at all" cachePolicy="none" />
        <Image source={source} alt="Anybody's" />
      </>,
    );
    const policy = (alt: string) => screen.getByLabelText(alt).props.cachePolicy;
    expect(policy("Theirs")).toBe("memory");
    expect(policy("Theirs too")).toBe("memory");
    expect(policy("Not at all")).toBe("none");
    expect(policy("Anybody's")).not.toBe("memory");
  });

  it("knows a picture again behind the next link to it (D-467)", async () => {
    const link = (until: number) => ({
      uri: `https://example.com/storage?key=hotel%2Fa.web&exp=${until}&sig=s${until}`,
    });
    await renderWithProviders(
      <>
        <Image source={link(1)} alt="Before" />
        <Image source={link(2)} alt="After" />
        <Image source={source} alt="Anybody's" />
      </>,
    );
    const keyOf = (alt: string) => screen.getByLabelText(alt).props.source[0].cacheKey;
    expect(keyOf("Before")).toBe("https://example.com/storage?key=hotel%2Fa.web");
    expect(keyOf("After")).toBe(keyOf("Before"));
    expect(keyOf("Anybody's")).toBeUndefined();
  });

  it("loads on a skeleton and drops it once the picture is in", async () => {
    const onLoad = jest.fn();
    await renderWithProviders(
      <Image source={source} alt="Lakeside pavilion" testID="photo" onLoad={onLoad} />,
    );
    const skeleton = screen.getByTestId("photo-skeleton", { includeHiddenElements: true });
    expect(skeleton.props.className).toContain("bg-surface-inset");
    await fireEvent(screen.getByLabelText("Lakeside pavilion"), "load", {
      nativeEvent: { cacheType: "none", source: { url: source.uri, width: 640, height: 400 } },
    });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("photo-skeleton", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId("photo").props.className).not.toContain("bg-surface-inset");
  });

  it("keeps the frame on a plain surface when the picture cannot load", async () => {
    const onError = jest.fn();
    const onLoadEnd = jest.fn();
    await renderWithProviders(
      <Image
        source={source}
        alt="Lakeside pavilion"
        radius="lg"
        testID="photo"
        onError={onError}
        onLoadEnd={onLoadEnd}
      />,
    );
    await fireEvent(screen.getByLabelText("Lakeside pavilion"), "error", {
      nativeEvent: { error: "404" },
    });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("photo-skeleton", { includeHiddenElements: true })).toBeNull();
    const frame = screen.getByTestId("photo");
    expect(frame.props.className).toContain("bg-surface-inset");
    expect(frame.props.className).toContain("rounded-lg");
  });
});
