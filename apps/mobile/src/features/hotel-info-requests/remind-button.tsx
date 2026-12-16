import { useRemindHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestFullView, HotelInfoRequestLinkEmail } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";

/**
 * Whether staff may remind the hotel now, as the API would accept it (Slice 14, D-201): the hotel still
 * has the form to fill in (open, or sent back for changes), the link has not expired, and AMPM entered a
 * recipient. The API also refuses a second reminder within a day, and says when the next may go.
 *
 * @example
 * canRemind(request); // false for a submitted request
 */
export function canRemind(request: HotelInfoRequestFullView): boolean {
  const filling = request.status === "open" || request.status === "changes_requested";
  return filling && !request.isExpired && request.recipientEmail !== null;
}

/** What a reminder's email came to, as a toast says it. */
export function reminderOutcomeText(
  email: HotelInfoRequestLinkEmail,
  recipientEmail: string | null,
): string {
  if (email === "queued") return `Reminder emailed to ${recipientEmail ?? "the recipient"}`;
  if (email === "mode_off") return "Not sent: the hotel form is off";
  if (email === "mode_test_only") return "Not sent: in test mode only test requests are emailed";
  return "The reminder could not be queued. Try again later";
}

export interface RemindButtonProps {
  /** The request in the full view: only a holder of `hotels.info_requests.update` gets it. */
  readonly request: HotelInfoRequestFullView;
}

/**
 * Remind (TW-99; Slice 14, D-201): emails the hotel's recipient a reminder now, without the link, which
 * the hotel may have forwarded: just when it was sent and until when it works. The toast says what
 * became of it, or why the API refused (a reminder in the last day names when the next may go). Shown
 * only where `canRemind` holds.
 *
 *   {canRemind(request) ? <RemindButton request={request} /> : null}
 */
export function RemindButton({ request }: RemindButtonProps) {
  const toast = useToast();
  const remind = useRemindHotelInfoRequest();
  const press = (): void => {
    if (remind.isPending) return;
    remind.mutate(request.id, {
      onSuccess: ({ email }) => {
        const tone = email === "queued" ? "success" : "warning";
        toast.show({ title: reminderOutcomeText(email, request.recipientEmail), tone });
      },
      onError: (error) => {
        const { message } = refusalOf(error, "Could not send the reminder");
        toast.show({ title: message, tone: "danger" });
      },
    });
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="bell"
      loading={remind.isPending}
      onPress={press}
      testID="request-remind"
    >
      Remind
    </Button>
  );
}
