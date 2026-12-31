import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, useArrowKeys } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

/** A picture in small, as the family and the team both have it. */
export interface StripPicture {
  readonly id: string;
  readonly caption: string | null;
  /** Null while the team's own copy can't be shown yet. */
  readonly thumbnailUrl: string | null;
}

interface ThumbnailProps {
  readonly picture: StripPicture;
  readonly label: string;
  readonly isOn: boolean;
  readonly onPress: () => void;
}

function Thumbnail({ picture, label, isOn, onPress }: ThumbnailProps) {
  return (
    <Pressable
      role="radio"
      aria-checked={isOn}
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        "h-16 w-16 overflow-hidden rounded-lg border-2",
        isOn ? "border-highlight" : "border-subtle",
        focusRingStyles,
      )}
      testID={`design-thumbnail-${picture.id}`}
    >
      {picture.thumbnailUrl ? (
        <MediaImage uri={picture.thumbnailUrl} alt="" radius="none" className="h-full w-full" />
      ) : (
        <View className="flex-1 items-center justify-center bg-surface-inset">
          <Icon name="image" tone="muted" />
        </View>
      )}
    </Pressable>
  );
}

export interface PictureStripProps {
  readonly pictures: readonly StripPicture[];
  readonly shownId: string | undefined;
  readonly onShow: (pictureId: string) => void;
  readonly className?: string | undefined;
}

/**
 * Every picture of a version in small, to go from one to another; nothing for one alone.
 *
 *   <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={show} />
 */
export function PictureStrip({ pictures, shownId, onShow, className }: PictureStripProps) {
  const arrowKeys = useArrowKeys("radio");
  if (pictures.length < 2) return null;
  return (
    <View
      role="radiogroup"
      aria-label="Pictures"
      className={cn("flex-row flex-wrap gap-2.5", className)}
      testID="design-pictures"
      {...arrowKeys}
    >
      {pictures.map((picture, index) => (
        <Thumbnail
          key={picture.id}
          picture={picture}
          label={[`Picture ${index + 1} of ${pictures.length}`, picture.caption]
            .filter(Boolean)
            .join(", ")}
          isOn={picture.id === shownId}
          onPress={() => onShow(picture.id)}
        />
      ))}
    </View>
  );
}
