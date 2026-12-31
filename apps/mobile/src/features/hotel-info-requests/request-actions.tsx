import { useState } from "react";

import { isLiveHotelInfoRequestStatus, type HotelInfoRequestFullView } from "@ampm/core";
import { Button, Row, Stack } from "@ampm/ui";

import { EditRequestSheet } from "./edit-request-sheet";
import { ExtendSheet } from "./extend-sheet";
import { RecordShareSheet } from "./record-share-sheet";
import { ReissueSheet } from "./reissue-sheet";
import { canRemind, RemindButton } from "./remind-button";
import { RevokeRequestConfirm } from "./revoke-request-confirm";

/** An action a live request takes; each opens its own sheet. */
type Action = "reissue" | "extend" | "share" | "edit" | "revoke";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether one more whole day fits: an extension adds its days to the later of now and the current
 * expiry, and the API accepts one that lands on `extendableUntil`, not past it.
 */
function hasRoomToExtend(request: HotelInfoRequestFullView, now: Date): boolean {
  if (request.extendableUntil === null) return false;
  const from = Math.max(now.getTime(), new Date(request.expiresAt).getTime());
  return new Date(request.extendableUntil).getTime() >= from + DAY_MS;
}

/**
 * Which actions a request takes: each only where the API would accept it.
 *
 * @example
 * requestActionsFor(expired).reissue; // false: an expired link is extended first
 */
export function requestActionsFor(
  request: HotelInfoRequestFullView,
  now: Date = new Date(),
): Record<Action, boolean> {
  const live = isLiveHotelInfoRequestStatus(request.status);
  const roomToExtend = hasRoomToExtend(request, now);
  return {
    // A reissue keeps the expiry, so an expired link is extended first.
    reissue: live && !request.isExpired,
    extend: live && roomToExtend,
    share: live,
    edit: live,
    revoke: request.status === "open" || request.status === "changes_requested",
  };
}

const LABELS: readonly { readonly action: Action; readonly label: string }[] = [
  { action: "extend", label: "More time" },
  { action: "reissue", label: "New link" },
  { action: "share", label: "Note how it went" },
  { action: "edit", label: "Edit" },
  { action: "revoke", label: "Stop it" },
];

interface ButtonsProps extends RequestActionsProps {
  readonly allowed: Record<Action, boolean>;
  readonly onOpen: (action: Action) => void;
}

/**
 * The actions the form's state allows: the one that moves it on as a button across the card (more time once the link
 * has ended, else a reminder), the others as words under it.
 */
function ActionButtons({ request, isLead = false, allowed, onOpen }: ButtonsProps) {
  const isExtendMain = request.isExpired && allowed.extend;
  const others = LABELS.filter(
    ({ action }) => allowed[action] && !(isExtendMain && action === "extend"),
  );
  // A form that is settled takes none of them.
  if (others.length === 0 && !isExtendMain) return null;
  return (
    <Stack gap={2.5} testID="request-actions">
      {isExtendMain ? (
        <Button
          variant={isLead ? "primary" : "secondary"}
          fullWidth
          onPress={() => onOpen("extend")}
          testID="request-extend"
        >
          Give it more time
        </Button>
      ) : null}
      {canRemind(request) ? <RemindButton request={request} /> : null}
      <Row className="flex-wrap gap-x-5 gap-y-0">
        {others.map(({ action, label }) => (
          <Button
            key={action}
            variant="link"
            size="sm"
            onPress={() => onOpen(action)}
            className="min-w-touch justify-start"
            testID={`request-${action}`}
          >
            {label}
          </Button>
        ))}
      </Row>
    </Stack>
  );
}

export interface RequestActionsProps {
  /** The request in the full view: only a holder of `hotels.info_requests.update` gets it. */
  readonly request: HotelInfoRequestFullView;
  /** They are what the page's ivory card is there for, so the first of them is its dark button. */
  readonly isLead?: boolean | undefined;
}

/**
 * A live request's actions (D-188 §7), for a holder of the update key: Remind (Slice 14: while the hotel
 * is filling in the form, its link stands and AMPM entered a recipient), Reissue (while the link has not
 * expired), Extend (while the policy leaves room for a day more), Record share, Edit and, for an open or
 * changes-requested request, Stop it. Each opens its sheet; the sheets stay mounted
 * so a refresh of the request never cuts one off mid-step.
 *
 *   {canUpdate && "events" in request ? <RequestActions request={request} /> : null}
 */
export function RequestActions({ request, isLead }: RequestActionsProps) {
  const [action, setAction] = useState<Action | null>(null);
  const close = (): void => setAction(null);
  return (
    <>
      <ActionButtons
        request={request}
        isLead={isLead}
        allowed={requestActionsFor(request)}
        onOpen={setAction}
      />
      <ReissueSheet open={action === "reissue"} request={request} onClose={close} />
      <ExtendSheet open={action === "extend"} request={request} onClose={close} />
      <RecordShareSheet open={action === "share"} requestId={request.id} onClose={close} />
      <EditRequestSheet open={action === "edit"} request={request} onClose={close} />
      <RevokeRequestConfirm open={action === "revoke"} request={request} onClose={close} />
    </>
  );
}
