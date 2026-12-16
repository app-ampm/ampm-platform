import { useRef, useState } from "react";

import { useBulkRefreshHotelInfoRequests, useHotelFormMode } from "@ampm/api-client";
import { HOTEL_INFO_REQUEST_BULK_MAX, type HotelStaffView } from "@ampm/core";
import { Button, Callout, Checkbox, Input, Sheet, Stack, Text, Toggle, useToast } from "@ampm/ui";

import { BulkRefreshResults } from "./bulk-refresh-results";
import { chosenText, hotelsMatching } from "./bulk-refresh.format";
import { FormModeNotice } from "./form-mode-notice";
import { refusalOf } from "./info-request.refusal";
import { useResetOnOpen } from "./use-reset-on-open";

type RequestUpdates = ReturnType<typeof useRequestUpdates>;

/** The sheet's state: the search, the hotels chosen, "Email it", and the answer that holds the links. */
function useRequestUpdates(open: boolean, onClose: () => void) {
  const toast = useToast();
  const bulk = useBulkRefreshHotelInfoRequests();
  const mode = useHotelFormMode({ enabled: open });
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [emailIt, setEmailIt] = useState(false);
  // Under way from the moment it is sent, before the mutation's pending state reaches a render.
  const sending = useRef(false);
  const { reset } = bulk;
  // The answer (and its links) is let go on close; each opening starts with nothing chosen.
  useResetOnOpen(open, () => {
    setSearch("");
    setChosen([]);
    setEmailIt(false);
  });
  const toggle = (hotelId: string, on: boolean): void =>
    setChosen((now) => (on ? [...now, hotelId] : now.filter((id) => id !== hotelId)));
  const submit = (): void => {
    if (sending.current || bulk.isPending || chosen.length === 0) return;
    sending.current = true;
    bulk.mutate(
      { hotelIds: [...chosen], emailIt },
      {
        onError: (error) => {
          const { message } = refusalOf(error, "Could not create the requests");
          toast.show({ title: message, tone: "danger" });
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  };
  // Closing while the requests are being made would lose the links the server is issuing.
  const close = (): void => {
    if (sending.current || bulk.isPending) return;
    reset();
    onClose();
  };
  return { bulk, mode, search, setSearch, chosen, toggle, emailIt, setEmailIt, submit, close };
}

/** A checkbox per hotel shown; past the cap the unchosen wait. */
function HotelCheckboxes({
  state,
  hotels,
}: {
  readonly state: RequestUpdates;
  readonly hotels: readonly HotelStaffView[];
}) {
  const full = state.chosen.length >= HOTEL_INFO_REQUEST_BULK_MAX;
  return hotels.map((hotel) => {
    const checked = state.chosen.includes(hotel.id);
    return (
      <Checkbox
        key={hotel.id}
        label={hotel.name}
        checked={checked}
        disabled={full && !checked}
        onCheckedChange={(on) => state.toggle(hotel.id, on)}
        testID={`request-updates-hotel-${hotel.id}`}
      />
    );
  });
}

/** The hotels to choose from, by search, each a checkbox; past the cap the rest wait. */
function HotelChoices({
  state,
  hotels,
}: {
  readonly state: RequestUpdates;
  readonly hotels: readonly HotelStaffView[];
}) {
  const shown = hotelsMatching(hotels, state.search);
  return (
    <Stack gap={3}>
      <Input
        label="Find a hotel"
        leadingIcon="search"
        value={state.search}
        onChangeText={state.setSearch}
        testID="request-updates-search"
      />
      <Text variant="bodySmall" tone="muted" accessibilityLiveRegion="polite">
        {chosenText(state.chosen.length)}
      </Text>
      {shown.length === 0 ? (
        <Text variant="bodySmall" tone="muted">
          No loaded hotel matches. Load more on the list, or change the search.
        </Text>
      ) : null}
      <HotelCheckboxes state={state} hotels={shown} />
    </Stack>
  );
}

/** Before sending: what a refresh is, "Email it" and the mode, then the hotels. */
function RequestUpdatesForm({
  state,
  hotels,
}: {
  readonly state: RequestUpdates;
  readonly hotels: readonly HotelStaffView[];
}) {
  return (
    <Stack gap={4}>
      <Callout kind="info" title="One refresh request per hotel" blur={false}>
        Each hotel gets its own link to update what changed. A hotel that already has a live request
        is skipped.
      </Callout>
      <Toggle
        label="Email it"
        description="AMPM emails each link to the recipient of the hotel's last request, when the hotel form's mode allows. A hotel with none gets its link to copy."
        value={state.emailIt}
        onValueChange={state.setEmailIt}
        testID="request-updates-email-it"
      />
      <FormModeNotice mode={state.mode} isTest={false} />
      <HotelChoices state={state} hotels={hotels} />
    </Stack>
  );
}

function RequestUpdatesFooter({ state }: { readonly state: RequestUpdates }) {
  if (state.bulk.data) {
    return (
      <Button fullWidth variant="secondary" onPress={state.close} testID="request-updates-done">
        Done
      </Button>
    );
  }
  const count = state.chosen.length;
  return (
    <Button
      fullWidth
      loading={state.bulk.isPending}
      disabled={count === 0}
      onPress={state.submit}
      testID="request-updates-submit"
    >
      {count === 1 ? "Send 1 request" : `Send ${count} requests`}
    </Button>
  );
}

export interface RequestUpdatesSheetProps {
  readonly open: boolean;
  /** The hotels the list has loaded: the ones to choose from. */
  readonly hotels: readonly HotelStaffView[];
  readonly onClose: () => void;
}

/**
 * "Request updates" from the Hotels list (Slice 14, D-201; plan §4.2): a seasonal refresh request for up
 * to 25 hotels at once, each with its own link, emailed to the recipient of the hotel's last request when
 * asked and the mode allows. The answer lists each hotel: its link, shown only here, with Copy, or why it
 * was skipped. While the requests are being made the sheet cannot be closed, so no link is lost.
 *
 *   <RequestUpdatesSheet open={open} hotels={hotels.items} onClose={() => setOpen(false)} />
 */
export function RequestUpdatesSheet({ open, hotels, onClose }: RequestUpdatesSheetProps) {
  const state = useRequestUpdates(open, onClose);
  const answer = state.bulk.data ?? null;
  return (
    <Sheet
      open={open}
      onClose={state.close}
      title={answer ? "Refresh requests" : "Request updates"}
      size="full"
      footer={<RequestUpdatesFooter state={state} />}
      testID="request-updates"
    >
      {answer ? (
        <BulkRefreshResults items={answer.items} />
      ) : (
        <RequestUpdatesForm state={state} hotels={hotels} />
      )}
    </Sheet>
  );
}
