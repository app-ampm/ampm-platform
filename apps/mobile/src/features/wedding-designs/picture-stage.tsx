import { Pressable, View } from "react-native";

import type { DesignDetail, DesignPicture } from "@ampm/core";
import { cn, focusRingStyles, Icon, PhotoPlaceholder } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { designScene } from "./designs.format";

export interface PictureStageProps {
  readonly design: Pick<DesignDetail, "title" | "category" | "function">;
  /** The one that is looked at; undefined while there is none. */
  readonly picture: DesignPicture | undefined;
  readonly className?: string | undefined;
}

/** A design's picture at its largest, whole: a poster is as much of a design as a stage, so nothing is cropped. */
export function PictureStage({ design, picture, className }: PictureStageProps) {
  if (!picture?.webUrl) {
    return <PhotoPlaceholder scene={designScene(design)} className={className ?? ""} />;
  }
  return (
    <View className={cn("overflow-hidden", className)}>
      {/* Absolute: the picture fills whatever height its frame is given. */}
      <MediaImage
        uri={picture.webUrl}
        alt={picture.caption ?? design.title}
        radius="none"
        contentFit="contain"
        contentPosition="top"
        className="absolute inset-0"
        testID="design-picture"
      />
    </View>
  );
}

interface ThumbnailProps {
  readonly picture: DesignPicture;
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
        <View className="h-full w-full items-center justify-center bg-surface-inset">
          <Icon name="image" tone="muted" />
        </View>
      )}
    </Pressable>
  );
}

export interface PictureStripProps {
  readonly pictures: readonly DesignPicture[];
  readonly shownId: string | undefined;
  readonly onShow: (pictureId: string) => void;
}

/** Every picture of a version in small, to go from one to another; nothing for one alone. */
export function PictureStrip({ pictures, shownId, onShow }: PictureStripProps) {
  if (pictures.length < 2) return null;
  return (
    <View
      role="radiogroup"
      aria-label="Pictures"
      className="flex-row flex-wrap gap-2.5 px-4.5 pt-4 md:px-7"
      testID="design-pictures"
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
