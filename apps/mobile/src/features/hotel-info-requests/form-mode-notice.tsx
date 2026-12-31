import type { UseQueryResult } from "@tanstack/react-query";

import type { HotelFormMode } from "@ampm/core";
import { Callout, Icon, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { formModeNotice } from "./info-requests.format";

export interface FormModeNoticeProps {
  /** The hotel form's mode, read afresh as the sheet opened (`useHotelFormMode`). */
  readonly mode: UseQueryResult<HotelFormMode>;
  /** Whether the request is a test, which test mode admits. */
  readonly isTest: boolean;
}

/**
 * What the hotel form's mode means for this request's link and its email, beside "Email it" (D-188 §6
 * and §7), as a quiet line: the sheet's one ivory card is for the link. A mode that cannot be read says so, and the create
 * answer still tells what became of the email.
 *
 *   <FormModeNotice mode={useHotelFormMode({ enabled: open })} isTest={draft.isTest} />
 */
export function FormModeNotice({ mode, isTest }: FormModeNoticeProps) {
  if (mode.isPending)
    return <Skeleton className="h-16 w-full rounded-md" testID="form-mode-loading" />;
  if (mode.isError) {
    return (
      <Callout
        kind="info"
        title="Could not tell whether hotel forms are on"
        action={{ label: "Try again", onPress: () => void mode.refetch() }}
        testID="form-mode-unknown"
      >
        You can still make the form. The answer says whether its link was emailed.
      </Callout>
    );
  }
  const notice = formModeNotice(mode.data, isTest);
  return (
    <Row gap={2.5} align="start" testID="form-mode">
      <Icon
        name={notice.kind === "success" ? "check" : "alert-circle"}
        size="sm"
        tone="accent"
        className="mt-0.5"
      />
      <Stack gap={1} className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary">
          {notice.title}
        </Text>
        <Text className="text-md">{notice.description}</Text>
      </Stack>
    </Row>
  );
}
