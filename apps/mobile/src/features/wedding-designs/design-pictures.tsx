import { useState } from "react";
import { View } from "react-native";

import { MAX_VERSION_PICTURES, type DesignVersion, type TeamPicture } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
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
import { AddPictureSheet } from "@/features/shown-versions/add-picture-sheet";
import { ChangePictureSheet } from "@/features/shown-versions/change-picture-sheet";
import type { PictureWrites } from "@/features/shown-versions/picture-writes";
import { RemovePictureSheet } from "@/features/shown-versions/remove-picture-sheet";
import type { PictureRights } from "@/features/shown-versions/version-pictures";

const EXAMPLE = "e.g. The stage from the lawn";

type Asking = "add" | "change" | "remove";

export interface DesignPicturesProps {
  /** What is drawn until there is a picture. */
  readonly design: DesignLook;
  readonly version: Pick<DesignVersion, "status" | "pictures">;
  readonly rights: PictureRights;
  readonly writes: PictureWrites;
  /** What the family says about the version, pinned on its pictures; left out for someone who doesn't read it. */
  readonly talk: DesignTalk | undefined;
  /** The one that is looked at: the first until another is chosen, or once the chosen one is off. */
  readonly picture: TeamPicture | undefined;
  readonly onShow: (pictureId: string) => void;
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

function PictureWords({ version, picture }: Pick<DesignPicturesProps, "version" | "picture">) {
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

interface ButtonsProps extends Pick<DesignPicturesProps, "version" | "picture" | "rights"> {
  readonly onAsk: (asking: Asking) => void;
}

/** What can be done with the pictures of a draft; a version the family was shown keeps them as they were. */
function PictureButtons({ version, picture, rights, onAsk }: ButtonsProps) {
  const { canAddPictures, canEditPictures, canRemovePictures } = rights;
  if (version.status !== "draft") return null;
  // The family can't be shown a design without one, so until then it is the page's gold button.
  const isNext = version.pictures.length === 0;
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
        <Button
          variant={isNext ? "primary" : "secondary"}
          onPress={() => onAsk("add")}
          testID="picture-add"
        >
          Add a picture
        </Button>
      ) : null}
    </Row>
  );
}

interface SheetsProps extends Pick<DesignPicturesProps, "writes" | "picture" | "onShow"> {
  readonly asking: Asking | null;
  readonly onClose: () => void;
}

/** What the buttons open over the page, one at a time. */
function PictureSheets({ writes, picture, asking, onShow, onClose }: SheetsProps) {
  const shared = { example: EXAMPLE, onClose };
  return (
    <>
      <AddPictureSheet {...shared} add={writes.add} isOpen={asking === "add"} onAdded={onShow} />
      {picture ? (
        <>
          <ChangePictureSheet
            {...{ picture, ...shared }}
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
 * The pictures of a version straight on the page (ADesignTeam): one at its largest with what the family pinned on it,
 * the others under it in small, what is said of it, and for a draft the way to add, change and take off.
 *
 *   <DesignPictures {...{ design, version, rights, writes, talk, picture }} onShow={show} />
 */
export function DesignPictures(props: DesignPicturesProps) {
  const { design, version, rights, writes, talk, picture, onShow } = props;
  const [asking, setAsking] = useState<Asking | null>(null);
  return (
    <View className="gap-3.5">
      <DesignStage
        {...{ design, picture, talk }}
        reader="ampm"
        className="h-56 w-full rounded-md md:aspect-video md:h-auto"
      />
      <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={onShow} />
      <Row gap={3} justify="between" wrap>
        <PictureWords version={version} picture={picture} />
        <PictureButtons {...{ version, picture, rights }} onAsk={setAsking} />
      </Row>
      <PictureSheets {...{ writes, picture, asking, onShow }} onClose={() => setAsking(null)} />
    </View>
  );
}
