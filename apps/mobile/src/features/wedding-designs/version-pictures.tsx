import { useState } from "react";
import { View } from "react-native";

import type { DesignVersionOf } from "@ampm/api-client";
import {
  MAX_DESIGN_PICTURES,
  type DesignDetail,
  type DesignPicture,
  type DesignVersion,
} from "@ampm/core";
import { Button, Row, StatusChip, Text } from "@ampm/ui";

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
import { RemovePictureSheet } from "./remove-picture-sheet";
import type { DesignRights } from "./use-design-permissions";

type Asking = "add" | "change" | "remove";

/** What keeps a picture from the family, on the picture itself; nothing once it is ready. */
function PictureChips({ picture }: { readonly picture: DesignPicture }) {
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
  readonly version: DesignVersion;
  readonly picture: DesignPicture | undefined;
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
      <Text weight="semibold" className="shrink" testID="design-picture-words">
        {picture.caption ?? "No caption"}
      </Text>
      <PictureChips picture={picture} />
    </Row>
  );
}

interface ButtonsProps extends WordsProps {
  readonly rights: DesignRights;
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
function PictureButtons({ version, picture, rights, onAsk }: ButtonsProps) {
  if (version.status !== "draft") return null;
  const isFirst = version.pictures.length === 0;
  const hasRoom = version.pictures.length < MAX_DESIGN_PICTURES;
  return (
    <Row gap={2} wrap className="shrink">
      {picture ? <OnThisPicture rights={rights} onAsk={onAsk} /> : null}
      {rights.canAddPictures && hasRoom ? (
        <Button
          // The next thing to do while there is none; sharing it once there is one.
          variant={isFirst ? "primary" : "secondary"}
          size={isFirst ? "md" : "sm"}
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
  readonly projectId: string;
  readonly design: DesignDetail;
  readonly version: DesignVersion;
  readonly rights: DesignRights;
  /** What the family says about the version, pinned on its pictures; left out for someone who doesn't read it. */
  readonly talk?: DesignTalk | undefined;
  /** The one that is looked at: the first until another is chosen, or once the chosen one is off. */
  readonly picture: DesignPicture | undefined;
  readonly onShow: (pictureId: string) => void;
  readonly className?: string | undefined;
}

/**
 * The pictures of a version (Admin-Designs): one at its largest, the others under it in small, what is said of it, and
 * for a draft the way to add, change and take off.
 *
 *   <VersionPictures {...{ projectId, design, version, rights, talk, picture }} onShow={show} />
 */
export function VersionPictures(props: VersionPicturesProps) {
  const { projectId, design, version, rights, talk, picture, onShow, className } = props;
  const [asking, setAsking] = useState<Asking | null>(null);
  const of: DesignVersionOf = { projectId, designId: design.id, versionId: version.id };
  const onClose = (): void => setAsking(null);
  return (
    <View className={className}>
      <DesignStage
        {...{ design, picture, talk }}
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
        <PictureButtons {...{ version, picture, rights }} onAsk={setAsking} />
      </Row>
      <AddPictureSheet of={of} isOpen={asking === "add"} onClose={onClose} onAdded={onShow} />
      {picture ? (
        <>
          <ChangePictureSheet {...{ of, picture, onClose }} isOpen={asking === "change"} />
          <RemovePictureSheet {...{ of, picture, onClose }} isOpen={asking === "remove"} />
        </>
      ) : null}
    </View>
  );
}
