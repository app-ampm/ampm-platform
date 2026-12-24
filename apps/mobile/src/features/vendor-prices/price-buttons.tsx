import type { VendorProposalItem } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import type { PriceRights } from "./use-vendor-price-permissions";

/** What one of the price's buttons opens. */
export type PriceAsking = "write" | "edit" | "share" | "take-back" | "answer";

export interface PriceButtonsProps {
  readonly versions: readonly VendorProposalItem[];
  readonly rights: PriceRights;
  readonly onAsk: (asking: PriceAsking) => void;
}

/** "Take it back"; by its number while a newer draft is the one on show. */
const takeBackLabel = (versions: readonly VendorProposalItem[]): string => {
  const waiting = versions.find(({ status }) => status === "shared");
  return waiting && waiting.id !== versions[0]?.id
    ? `Take version ${waiting.versionNumber} back`
    : "Take it back";
};

/** What comes next leads: showing the draft, or writing what they asked for. */
export function PriceButtons({ versions, rights, onAsk }: PriceButtonsProps) {
  const [newest] = versions;
  const isAskedAgain = newest?.status === "revision_requested";
  return (
    <Row gap={2.5} wrap>
      {rights.canShare ? (
        <Button variant="highlight" icon="send" onPress={() => onAsk("share")} testID="price-share">
          Share with the family
        </Button>
      ) : null}
      {rights.canEdit ? (
        <Button variant="secondary" icon="edit" onPress={() => onAsk("edit")} testID="price-edit">
          Change the draft
        </Button>
      ) : null}
      {rights.canRecord ? (
        <Button variant="highlight" onPress={() => onAsk("answer")} testID="price-answer">
          Write down their yes or no
        </Button>
      ) : null}
      {rights.canWrite ? (
        <Button
          variant={isAskedAgain ? "highlight" : "secondary"}
          icon={newest ? undefined : "plus"}
          onPress={() => onAsk("write")}
          testID="price-write"
        >
          {newest ? `Write version ${newest.versionNumber + 1}` : "Write a price"}
        </Button>
      ) : null}
      {rights.canTakeBack ? (
        <Button variant="ghost" onPress={() => onAsk("take-back")} testID="price-take-back">
          {takeBackLabel(versions)}
        </Button>
      ) : null}
    </Row>
  );
}
