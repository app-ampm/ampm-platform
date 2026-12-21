import type { MediaAssetView } from "@ampm/core";
import { Row, StatusChip } from "@ampm/ui";

import {
  rightsLabel,
  rightsTone,
  scanStatusLabel,
  scanStatusTone,
  visibilityLabel,
  visibilityTone,
} from "./media.format";

/**
 * Who can see a photo or video and whether AMPM may use it, as chips that wrap; its virus check too while
 * that is not done, since a file that passed needs no chip.
 *
 *   <MediaChips media={media} />
 */
export function MediaChips({ media }: { readonly media: MediaAssetView }) {
  return (
    <Row gap={1.5} wrap>
      {media.scanStatus === "clean" ? null : (
        <StatusChip
          label={scanStatusLabel(media.scanStatus)}
          tone={scanStatusTone(media.scanStatus)}
          size="sm"
        />
      )}
      <StatusChip
        label={visibilityLabel(media.visibility)}
        tone={visibilityTone(media.visibility)}
        size="sm"
      />
      <StatusChip
        label={rightsLabel(media.rightsStatus)}
        tone={rightsTone(media.rightsStatus)}
        size="sm"
      />
    </Row>
  );
}
