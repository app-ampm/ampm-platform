import type { ReactNode } from "react";

import type { DesignDetail, DesignVersion } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import type { DesignMove } from "./design-moves";
import { draftOf, nextVersionNumber } from "./designs.format";
import type { DesignRights } from "./use-design-permissions";

/** What a button on a design's page opens over it. */
export type DesignAsking = DesignMove | "edit" | "start" | "words" | "share";

export interface DesignButtonsProps {
  readonly design: DesignDetail;
  readonly version: DesignVersion | null;
  readonly rights: DesignRights;
  readonly onAsk: (asking: DesignAsking) => void;
  /** Whose comment waits for AMPM, and the way to answer it; left out while none does. */
  readonly answer?: { readonly name: string; readonly onPress: () => void } | undefined;
}

type PartProps = Omit<DesignButtonsProps, "version"> & { readonly version: DesignVersion };

/** What a draft still allows. */
function DraftButtons({ version, rights, onAsk }: PartProps) {
  const hasPictures = version.pictures.length > 0;
  return (
    <>
      {rights.canShare && hasPictures ? (
        <Button icon="send" onPress={() => onAsk("share")} testID="design-share">
          Share with the family
        </Button>
      ) : null}
      {rights.canEdit ? (
        <Button variant="secondary" onPress={() => onAsk("words")} testID="design-write">
          {version.summary ? "Change the words" : "Write what it shows"}
        </Button>
      ) : null}
      {rights.canDelete ? (
        <Button variant="ghost" onPress={() => onAsk("delete-version")} testID="design-drop">
          Delete this version
        </Button>
      ) : null}
    </>
  );
}

/** Whether the family left it with AMPM to make another: they asked for changes, said no, or it was taken back. */
const needsAnother = (version: DesignVersion | null): boolean =>
  version === null || ["revision_requested", "rejected", "withdrawn"].includes(version.status);

/** Start the next version; not while one is in the making, which is looked at instead. */
function StartButton({ design, version, rights, onAsk }: DesignButtonsProps) {
  if (!rights.canStart || draftOf(design)) return null;
  return (
    <Button
      variant={needsAnother(version) ? "primary" : "secondary"}
      icon="plus"
      onPress={() => onAsk("start")}
      testID="design-start"
    >
      {`Add version ${nextVersionNumber(design)}`}
    </Button>
  );
}

const Buttons = ({ children }: { readonly children: ReactNode }) => (
  <Row gap={2.5} wrap className="mt-auto pt-1">
    {children}
  </Row>
);

/**
 * What comes next for the version that is looked at (Admin-Designs): share a draft, answer what the family wrote, take
 * back what they are deciding on, or start another. The one gold button is the next step.
 *
 *   <DesignButtons {...{ design, version, rights }} onAsk={setAsking} />
 */
export function DesignButtons({ design, version, rights, onAsk, answer }: DesignButtonsProps) {
  const isDraft = version?.status === "draft";
  // Another version is the next step where they asked for one; until then, their question is.
  const isNext = !(needsAnother(version) && rights.canStart && !draftOf(design));
  return (
    <Buttons>
      {version && isDraft ? <DraftButtons {...{ design, version, rights, onAsk }} /> : null}
      {answer ? (
        <Button
          variant={isNext ? "primary" : "secondary"}
          icon="message"
          onPress={answer.onPress}
          testID="design-answer-family"
        >
          {`Answer ${answer.name}`}
        </Button>
      ) : null}
      {isDraft ? null : <StartButton {...{ design, version, rights, onAsk }} />}
      {version?.status === "shared" && rights.canTakeBack ? (
        <Button variant="secondary" onPress={() => onAsk("take-back")} testID="design-take-back">
          Take it back
        </Button>
      ) : null}
    </Buttons>
  );
}
