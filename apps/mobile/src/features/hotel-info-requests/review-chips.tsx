import type { HotelInfoRequestSubmissionView } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import {
  infoRequestPhotoPermissionLabel,
  infoRequestPhotoPermissionTone,
} from "./info-requests.format";

export interface ReviewChipsProps {
  readonly submission: HotelInfoRequestSubmissionView;
  /** AMPM's reference official website, from the request's own detail (null when none is held). */
  readonly officialWebsite: string | null;
}

/**
 * The staff review's header chips (plan §4.6): whether every contributor's mobile was checked by SMS, the
 * submitter's photo permission (7.5), and whether AMPM holds an official website for the hotel, with the
 * address itself below when it does.
 *
 *   <ReviewChips submission={submission} officialWebsite={request.officialWebsite} />
 */
export function ReviewChips({ submission, officialWebsite }: ReviewChipsProps) {
  return (
    <Stack gap={2} testID="review-chips">
      <Row gap={2} wrap align="center">
        <StatusChip
          label={submission.mobileChecked ? "Mobiles checked by SMS" : "Mobiles not checked"}
          tone={submission.mobileChecked ? "success" : "warning"}
          size="sm"
          testID="review-mobile-checked"
        />
        <StatusChip
          label={infoRequestPhotoPermissionLabel(submission.photoPermission)}
          tone={infoRequestPhotoPermissionTone(submission.photoPermission)}
          size="sm"
          testID="review-photo-permission"
        />
        <StatusChip
          label={officialWebsite ? "Official website on file" : "No official website"}
          tone={officialWebsite ? "info" : "neutral"}
          size="sm"
          testID="review-official-website"
        />
      </Row>
      {officialWebsite ? (
        <Text variant="bodySmall" tone="muted">
          {officialWebsite}
        </Text>
      ) : null}
    </Stack>
  );
}
