import { View } from "react-native";

import type { HotelInfoRequestSubmissionView } from "@ampm/core";
import { Icon, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { infoRequestPhotoPermissionLabel } from "./info-requests.format";

export interface ReviewChipsProps {
  readonly submission: HotelInfoRequestSubmissionView;
  /** The hotel's own website as AMPM noted it, from the form's detail (null when none is held). */
  readonly officialWebsite: string | null;
}

interface CheckProps {
  readonly isGood: boolean;
  readonly label: string;
  readonly detail?: string | undefined;
  readonly testID: string;
}

/** One thing to know before taking an answer: settled with a tick, or worth a look. */
function Check({ isGood, label, detail, testID }: CheckProps) {
  return (
    <Row gap={3} align="start" className="border-t border-subtle py-3" testID={testID}>
      <Icon
        name={isGood ? "check" : "alert-circle"}
        size="sm"
        tone="accent"
        label={isGood ? "Fine" : "Look at this"}
        className="mt-0.5"
      />
      <Stack gap={0} className="min-w-0 flex-1">
        <Text tone="primary" className="text-md">
          {label}
        </Text>
        {detail ? (
          <Text tone="muted" className="text-sm">
            {detail}
          </Text>
        ) : null}
      </Stack>
    </Row>
  );
}

/**
 * What to know before using the answers (plan §4.6), as a short list: whether every person's mobile was
 * checked by SMS, whether we may show their photos (question 7.5), and whether AMPM holds the hotel's own
 * website, with the address under it when it does.
 *
 *   <ReviewChips submission={submission} officialWebsite={request.officialWebsite} />
 */
export function ReviewChips({ submission, officialWebsite }: ReviewChipsProps) {
  const { mobileChecked, photoPermission } = submission;
  return (
    <Panel title="Before you use it" testID="review-chips">
      <View className="border-b border-subtle">
        <Check
          isGood={mobileChecked}
          label={mobileChecked ? "Their mobiles are checked" : "Their mobiles are not checked"}
          testID="review-mobile-checked"
        />
        <Check
          isGood={photoPermission === "yes"}
          label={infoRequestPhotoPermissionLabel(photoPermission)}
          testID="review-photo-permission"
        />
        <Check
          isGood={officialWebsite !== null}
          label={officialWebsite ? "We have their website" : "We don’t have their website"}
          detail={officialWebsite ?? undefined}
          testID="review-official-website"
        />
      </View>
    </Panel>
  );
}
