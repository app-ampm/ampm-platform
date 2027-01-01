import type { VendorProposalItem } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import type { PriceRights } from "./use-vendor-price-permissions";

/** What one of the price's buttons opens. */
export type PriceAsking = "write" | "share" | "take-back" | "answer";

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

/** What comes next for a price that is not a draft: their answer written down, another version, or taking it back. */
export function PriceButtons({ versions, rights, onAsk }: PriceButtonsProps) {
  const [newest] = versions;
  const isAskedAgain = newest?.status === "revision_requested";
  if (!rights.canRecord && !rights.canWrite && !rights.canTakeBack) return null;
  return (
    <Row gap={2.5} wrap>
      {rights.canRecord ? (
        <Button onPress={() => onAsk("answer")} testID="price-answer">
          Write down their yes or no
        </Button>
      ) : null}
      {rights.canWrite ? (
        <Button
          variant={isAskedAgain ? "primary" : "secondary"}
          icon={newest ? undefined : "plus"}
          onPress={() => onAsk("write")}
          testID="price-write"
        >
          {newest ? `Write version ${newest.versionNumber + 1}` : "Write a price"}
        </Button>
      ) : null}
      {rights.canTakeBack ? (
        <Button variant="link" onPress={() => onAsk("take-back")} testID="price-take-back">
          {takeBackLabel(versions)}
        </Button>
      ) : null}
    </Row>
  );
}
