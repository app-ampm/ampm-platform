import { useState } from "react";
import { View } from "react-native";

import { useMediaUrl } from "@ampm/api-client";
import type { DesignListItem } from "@ampm/core";
import { Button, cn, PhotoPlaceholder, PictureViewer, PinnedPicture } from "@ampm/ui";

import type { ThreadSide } from "@/features/consultancy/proposal.format";

import { designScene } from "./design-look";
import { pinsOn } from "./design-talk.format";
import type { DesignTalk } from "./use-design-talk";

/** A picture at its largest, as the family and the team both have it. */
export interface StagePicture {
  readonly id: string;
  readonly caption: string | null;
  /** Null while the team's own copy can't be shown yet. */
  readonly webUrl: string | null;
}

export interface DesignStageProps {
  readonly design: Pick<DesignListItem, "title" | "category" | "function">;
  /** The one that is looked at; undefined while there is none. */
  readonly picture: StagePicture | undefined;
  /** What is said about the version, for its pins; left out for a reader who doesn't read it. */
  readonly talk?: DesignTalk | undefined;
  /** Whose side the reader is on. */
  readonly reader: ThreadSide;
  /** A press on the picture begins a comment on that place. */
  readonly canPin?: boolean | undefined;
  /** Size and corners. */
  readonly className?: string | undefined;
}

type ShownProps = Omit<DesignStageProps, "picture"> & {
  readonly picture: StagePicture;
  readonly uri: string;
};

interface SeeLargerProps extends Pick<ShownProps, "picture" | "uri"> {
  readonly alt: string;
}

/** The way to see it in the whole window, on the picture's corner. */
function SeeLarger({ picture, uri, alt }: SeeLargerProps) {
  const [isLarge, setLarge] = useState(false);
  return (
    <>
      <Button
        variant="paper"
        size="sm"
        icon="expand"
        accessibilityLabel="See the picture larger"
        onPress={() => setLarge(true)}
        // Absolute: over the corner of the picture (App-Approve).
        className="absolute right-4.5 top-2 md:top-4.5"
        testID="design-picture-larger"
      />
      <PictureViewer
        open={isLarge}
        onClose={() => setLarge(false)}
        source={{ uri }}
        alt={alt}
        caption={picture.caption ?? undefined}
        testID="design-viewer"
      />
    </>
  );
}

function ShownPicture({ design, picture, uri, talk, reader, canPin, className }: ShownProps) {
  const alt = picture.caption ?? design.title;
  const { about, isWriting, selectedId = null, begin, select } = talk ?? {};
  const isPlacing = isWriting && about?.kind === "place" && about.pin.pictureId === picture.id;
  return (
    <View className={cn("overflow-hidden bg-surface-elevated", className)}>
      <PinnedPicture
        // Another picture has a shape of its own.
        key={picture.id}
        source={{ uri }}
        alt={alt}
        pins={pinsOn(talk?.threads ?? [], picture.id, reader)}
        selectedId={selectedId}
        onPin={(id) => select?.(id)}
        onPlace={
          canPin && begin
            ? (place) => begin({ kind: "place", pin: { pictureId: picture.id, ...place } })
            : undefined
        }
        placing={isPlacing ? about.pin : null}
        // Absolute: the picture has whatever height its frame is given.
        className="absolute inset-0"
        testID="design-picture"
      />
      <SeeLarger {...{ picture, uri, alt }} />
    </View>
  );
}

/**
 * A design's picture at its largest with what was said on it (App-Approve, Portal-Approve, Admin-Designs), whole: a
 * poster is as much of a design as a stage, so nothing is cropped. Until there is a picture, the drawing of what it is for.
 *
 *   <DesignStage design={design} picture={picture} talk={talk} reader="client" canPin className="h-80 w-full" />
 */
export function DesignStage(props: DesignStageProps) {
  const { design, picture, className = "" } = props;
  const uri = useMediaUrl()(picture?.webUrl);
  if (!picture || !uri)
    return <PhotoPlaceholder scene={designScene(design)} className={className} />;
  return <ShownPicture {...props} picture={picture} uri={uri} />;
}
