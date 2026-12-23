import { useRef, useState } from "react";
import { View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";

import { cn } from "../../lib/cn";
import { Image, type ImageProps } from "../image";
import { NewPin, PicturePin, type PicturePinSpec } from "./picture-pin";
import { placeAt, sizeInFrame, type PicturePlace, type PictureSize } from "./picture-place";

export interface PinnedPictureProps {
  readonly source: Exclude<ImageProps["source"], undefined>;
  /** What the picture shows. */
  readonly alt: string;
  /** What was said about places in it. */
  readonly pins: readonly PicturePinSpec[];
  /** The pin whose words are looked at. */
  readonly selectedId?: string | null | undefined;
  readonly onPin: (id: string) => void;
  /** Called with the place that is pressed; left out where nothing can be added. */
  readonly onPlace?: ((place: PicturePlace) => void) | undefined;
  /** The place a comment is being written about. */
  readonly placing?: PicturePlace | null | undefined;
  /** Size and corners of the frame, which the picture is drawn whole in: `h-72 w-full`. */
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/** How far a finger may slip, in pixels, and still have pressed one place: more is a scroll. */
const SLIP = 10;

interface PlacesProps {
  readonly size: PictureSize;
  readonly onPlace: (place: PicturePlace) => void;
}

/**
 * Takes a press anywhere on the picture. Not a Pressable: a browser doesn't say where in one a press fell. Somebody
 * who can't point writes about the picture without a pin, so it has nothing to say to a screen reader.
 */
function Places({ size, onPlace }: PlacesProps) {
  const from = useRef({ pageX: 0, pageY: 0 });
  const begin = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent): void => {
    from.current = { pageX, pageY };
  };
  const end = ({ nativeEvent }: GestureResponderEvent): void => {
    const { pageX, pageY, locationX, locationY } = nativeEvent;
    const slip = Math.hypot(pageX - from.current.pageX, pageY - from.current.pageY);
    if (slip <= SLIP) onPlace(placeAt(locationX, locationY, size));
  };
  return (
    <View
      // Absolute: over all of the picture, and under its pins.
      className="absolute inset-0 web:cursor-crosshair"
      onStartShouldSetResponder={() => true}
      onResponderGrant={begin}
      onResponderRelease={end}
      testID="picture-places"
    />
  );
}

/** The size the picture has in its frame, once both are known. */
function useShownSize() {
  const [frame, setFrame] = useState<PictureSize | null>(null);
  const [picture, setPicture] = useState<PictureSize | null>(null);
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent): void =>
    setFrame({ width: layout.width, height: layout.height });
  const onLoad: NonNullable<ImageProps["onLoad"]> = ({ source: { width, height } }) => {
    if (width > 0 && height > 0) setPicture({ width, height });
  };
  return { size: frame && picture ? sizeInFrame(frame, picture) : null, onLayout, onLoad };
}

const WHOLE_FRAME = { width: "100%", height: "100%" } as const;

/**
 * A picture shown whole with numbered pins on it, each on the same place whatever the size it is drawn at (App-Approve,
 * Portal-Approve). With `onPlace` a press anywhere else on it says where. Give it a new `key` for another picture.
 *
 *   <PinnedPicture source={{ uri }} alt="The sangeet stage" pins={pins} selectedId={id} onPin={select}
 *     onPlace={canWrite ? setPlace : undefined} placing={place} className="h-72 w-full" />
 */
export function PinnedPicture(props: PinnedPictureProps) {
  const { source, alt, pins, selectedId, onPin, onPlace, placing, className, testID } = props;
  const { size, onLayout, onLoad } = useShownSize();
  return (
    <View
      className={cn("items-center justify-center overflow-hidden", className)}
      onLayout={onLayout}
      testID={testID}
    >
      {/* A run-time number: the picture's own shape, so that a pin's place is a share of it. */}
      <View style={size ?? WHOLE_FRAME}>
        <Image
          {...{ source, alt, onLoad }}
          radius="none"
          contentFit="contain"
          className="h-full w-full"
          testID={testID ? `${testID}-image` : undefined}
        />
        {size && onPlace ? <Places size={size} onPlace={onPlace} /> : null}
        {size
          ? pins.map((pin) => (
              <PicturePin
                key={pin.id}
                pin={pin}
                isSelected={pin.id === selectedId}
                onPress={onPin}
              />
            ))
          : null}
        {size && placing ? <NewPin place={placing} /> : null}
      </View>
    </View>
  );
}
