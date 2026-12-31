import { useState } from "react";
import { View } from "react-native";

import { MAX_VERSION_PICTURES, type TeamPicture, type VersionStatus } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import type { DesignLook } from "@/features/designs/design-look";
import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import {
  rightsClearedForClients,
  rightsLabel,
  scanStatusLabel,
  scanStatusTone,
} from "@/features/hotels-admin/media.format";

import { AddPictureSheet } from "./add-picture-sheet";
import { ChangePictureSheet } from "./change-picture-sheet";
import type { PictureWrites } from "./picture-writes";
import { RemovePictureSheet } from "./remove-picture-sheet";

type Asking = "add" | "change" | "remove";

/** What the reader may do with the pictures of a draft. */
export interface PictureRights {
  readonly canAddPictures: boolean;
  readonly canEditPictures: boolean;
  readonly canRemovePictures: boolean;
}

interface PicturedVersion {
  readonly status: VersionStatus;
  readonly pictures: readonly TeamPicture[];
}

/** What keeps a picture from the family, beside its caption; nothing once it is ready. */
function PictureMarks({ picture }: { readonly picture: TeamPicture }) {
  const { scanStatus, rightsStatus } = picture;
  return (
    <>
      {scanStatus === "clean" ? null : (
        <StatusMark label={scanStatusLabel(scanStatus)} tone={scanStatusTone(scanStatus)} />
      )}
      {rightsClearedForClients(rightsStatus) ? null : (
        <StatusMark label={rightsLabel(rightsStatus)} tone="danger" />
      )}
    </>
  );
}

interface WordsProps {
  readonly version: PicturedVersion;
  readonly picture: TeamPicture | undefined;
}

function PictureWords({ version, picture }: WordsProps) {
  if (!picture) {
    return (
      <Text tone="muted" className="min-w-36 flex-1 text-md">
        {version.status === "draft" ? "No pictures yet" : "No pictures"}
      </Text>
    );
  }
  return (
    <Row gap={3} wrap className="min-w-36 flex-1">
      <Text className="shrink text-md" testID="version-picture-words">
        {picture.caption ?? "No caption"}
      </Text>
      <PictureMarks picture={picture} />
    </Row>
  );
}

interface ButtonsProps extends WordsProps {
  readonly rights: PictureRights;
  readonly onAsk: (asking: Asking) => void;
}

/** What can be done with the pictures of a draft; a version the family was shown keeps them as they were. */
function PictureButtons({ version, picture, rights, onAsk }: ButtonsProps) {
  const { canAddPictures, canEditPictures, canRemovePictures } = rights;
  if (version.status !== "draft") return null;
  const hasRoom = version.pictures.length < MAX_VERSION_PICTURES;
  return (
    <Row gap={4.5} wrap className="shrink">
      {picture && canEditPictures ? (
        <Button variant="link" onPress={() => onAsk("change")} testID="picture-change">
          Change
        </Button>
      ) : null}
      {picture && canRemovePictures ? (
        <Button variant="link" onPress={() => onAsk("remove")} testID="picture-remove">
          Take off
        </Button>
      ) : null}
      {canAddPictures && hasRoom ? (
        <Button variant="secondary" onPress={() => onAsk("add")} testID="picture-add">
          Add a picture
        </Button>
      ) : null}
    </Row>
  );
}

export interface VersionPicturesProps {
  /** What is drawn until there is a picture. */
  readonly look: DesignLook;
  readonly version: PicturedVersion;
  readonly rights: PictureRights;
  readonly writes: PictureWrites;
  /** A caption somebody could have written. */
  readonly example: string;
  /** The one that is looked at: the first until another is chosen, or once the chosen one is off. */
  readonly picture: TeamPicture | undefined;
  readonly onShow: (pictureId: string) => void;
}

interface SheetsProps extends Pick<
  VersionPicturesProps,
  "writes" | "example" | "picture" | "onShow"
> {
  readonly asking: Asking | null;
  readonly onClose: () => void;
}

/** What the buttons open over the page, one at a time. */
function PictureSheets({ writes, example, picture, asking, onShow, onClose }: SheetsProps) {
  return (
    <>
      <AddPictureSheet
        add={writes.add}
        example={example}
        isOpen={asking === "add"}
        onClose={onClose}
        onAdded={onShow}
      />
      {picture ? (
        <>
          <ChangePictureSheet
            {...{ picture, example, onClose }}
            update={writes.change}
            isOpen={asking === "change"}
          />
          <RemovePictureSheet
            {...{ picture, onClose }}
            remove={writes.remove}
            isOpen={asking === "remove"}
          />
        </>
      ) : null}
    </>
  );
}

/**
 * The pictures of an invitation's version straight on the page, as a design's stand (ADesignTeam): one at its largest,
 * the others under it in small, what is said of it, and for a draft the way to add, change and take off.
 *
 *   <VersionPictures {...{ look, version, rights, writes, picture }} example="…" onShow={show} />
 */
export function VersionPictures(props: VersionPicturesProps) {
  const { look, version, rights, writes, example, picture, onShow } = props;
  const [asking, setAsking] = useState<Asking | null>(null);
  return (
    <View className="gap-3.5">
      <DesignStage
        design={look}
        picture={picture}
        reader="ampm"
        className="h-72 w-full rounded-md md:h-96 lg:h-112"
      />
      <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={onShow} />
      <Row gap={3} justify="between" wrap>
        <PictureWords version={version} picture={picture} />
        <PictureButtons {...{ version, picture, rights }} onAsk={setAsking} />
      </Row>
      <PictureSheets
        {...{ writes, example, picture, asking, onShow }}
        onClose={() => setAsking(null)}
      />
    </View>
  );
}
