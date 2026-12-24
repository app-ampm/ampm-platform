import { useState } from "react";
import { View } from "react-native";

import { MAX_VERSION_PICTURES, type TeamPicture, type VersionStatus } from "@ampm/core";
import { Button, Row, StatusChip, Text } from "@ampm/ui";

import type { DesignLook } from "@/features/designs/design-look";
import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import type { DesignTalk } from "@/features/designs/use-design-talk";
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

/** What keeps a picture from the family, on the picture itself; nothing once it is ready. */
function PictureChips({ picture }: { readonly picture: TeamPicture }) {
  const { scanStatus, rightsStatus } = picture;
  return (
    <>
      {scanStatus === "clean" ? null : (
        <StatusChip label={scanStatusLabel(scanStatus)} tone={scanStatusTone(scanStatus)} />
      )}
      {rightsClearedForClients(rightsStatus) ? null : (
        <StatusChip label={rightsLabel(rightsStatus)} tone="danger" />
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
      <Text tone="muted" className="min-w-36 flex-1">
        {version.status === "draft" ? "No pictures yet" : "No pictures"}
      </Text>
    );
  }
  return (
    <Row gap={2.5} wrap className="min-w-36 flex-1">
      <Text weight="semibold" className="shrink" testID="version-picture-words">
        {picture.caption ?? "No caption"}
      </Text>
      <PictureChips picture={picture} />
    </Row>
  );
}

interface ButtonsProps extends WordsProps {
  readonly rights: PictureRights;
  /** A picture is the next thing to do while there is none: the page's one gold button. */
  readonly isFirstNext: boolean;
  readonly onAsk: (asking: Asking) => void;
}

/** Said and allowed of the one picture that is looked at. */
function OnThisPicture({ rights, onAsk }: Pick<ButtonsProps, "rights" | "onAsk">) {
  return (
    <>
      {rights.canEditPictures ? (
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          onPress={() => onAsk("change")}
          testID="picture-change"
        >
          Change
        </Button>
      ) : null}
      {rights.canRemovePictures ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          onPress={() => onAsk("remove")}
          testID="picture-remove"
        >
          Take off
        </Button>
      ) : null}
    </>
  );
}

/** What can be done with the pictures of a draft; a version the family was shown keeps them as they were. */
function PictureButtons({ version, picture, rights, isFirstNext, onAsk }: ButtonsProps) {
  if (version.status !== "draft") return null;
  const isNext = isFirstNext && version.pictures.length === 0;
  const hasRoom = version.pictures.length < MAX_VERSION_PICTURES;
  return (
    <Row gap={2} wrap className="shrink">
      {picture ? <OnThisPicture rights={rights} onAsk={onAsk} /> : null}
      {rights.canAddPictures && hasRoom ? (
        <Button
          variant={isNext ? "primary" : "secondary"}
          size={isNext ? "md" : "sm"}
          icon="upload"
          onPress={() => onAsk("add")}
          testID="picture-add"
        >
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
  /** Whether the family can't be shown it without a picture, as a design. */
  readonly needsOne: boolean;
  /** A caption somebody could have written. */
  readonly example: string;
  /** What the family says about the version, pinned on its pictures; left out for someone who doesn't read it. */
  readonly talk?: DesignTalk | undefined;
  /** The one that is looked at: the first until another is chosen, or once the chosen one is off. */
  readonly picture: TeamPicture | undefined;
  readonly onShow: (pictureId: string) => void;
  readonly className?: string | undefined;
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
 * The pictures of a version (Admin-Designs, Admin-Invitations): one at its largest, the others under it in small, what
 * is said of it, and for a draft the way to add, change and take off.
 *
 *   <VersionPictures {...{ look: design, version, rights, writes, picture }} needsOne example="…" onShow={show} />
 */
export function VersionPictures(props: VersionPicturesProps) {
  const { look, version, rights, writes, needsOne, talk, picture, onShow, className } = props;
  const { example } = props;
  const [asking, setAsking] = useState<Asking | null>(null);
  return (
    <View className={className}>
      <DesignStage
        {...{ design: look, picture, talk }}
        reader="ampm"
        className="h-72 w-full md:h-96 lg:h-auto lg:max-h-160 lg:min-h-96 lg:flex-1"
      />
      <PictureStrip
        pictures={version.pictures}
        shownId={picture?.id}
        onShow={onShow}
        className="px-4.5 pt-4 md:px-7"
      />
      <Row gap={3} justify="between" wrap className="px-4.5 py-4 md:px-7">
        <PictureWords version={version} picture={picture} />
        <PictureButtons
          {...{ version, picture, rights }}
          isFirstNext={needsOne}
          onAsk={setAsking}
        />
      </Row>
      <PictureSheets
        {...{ writes, example, picture, asking, onShow }}
        onClose={() => setAsking(null)}
      />
    </View>
  );
}
