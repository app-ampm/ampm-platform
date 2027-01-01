import { Row } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import {
  rightsLabel,
  rightsTone,
  scanStatusLabel,
  scanStatusTone,
  visibilityLabel,
  visibilityTone,
  type MediaItem,
} from "./media.format";

/**
 * Who can see a photo or video and whether AMPM may use it, in words that wrap; its virus check too while that is
 * not done, since a file that passed needs no word.
 *
 *   <MediaState media={media} />
 */
export function MediaState({ media }: { readonly media: MediaItem }) {
  const { scanStatus, visibility, rightsStatus } = media;
  return (
    <Row wrap align="center" className="gap-x-3 gap-y-0.5">
      {scanStatus === "clean" ? null : (
        <StatusMark label={scanStatusLabel(scanStatus)} tone={scanStatusTone(scanStatus)} />
      )}
      <StatusMark label={visibilityLabel(visibility)} tone={visibilityTone(visibility)} />
      <StatusMark label={rightsLabel(rightsStatus)} tone={rightsTone(rightsStatus)} />
    </Row>
  );
}
