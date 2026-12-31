import { View } from "react-native";

import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { ListItem, Stack, Text, type PressTarget } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { infoRequestHotelName, requestRowSummary } from "./info-requests.format";
import { requestMark, requestUnderName } from "./requests-list.format";

type Request = HotelInfoRequestSummaryView;

/** Screen readers hear the row beside the list as selected in the app, and as the current one in a browser. */
const CHOSEN_A11Y = { "aria-current": "true", accessibilityState: { selected: true } } as const;

/** Where the form stands, and since when. */
function Standing({ request }: { readonly request: Request }) {
  const { label, tone, under } = requestMark(request, new Date());
  return (
    <Stack align="end">
      <StatusMark label={label} tone={tone} />
      <Text tone="muted" className="text-xs">
        {under}
      </Text>
    </Stack>
  );
}

export interface RequestRowsProps {
  readonly requests: readonly Request[];
  /** The form that stands beside the list, at a desk. */
  readonly chosen?: Request | undefined;
  /** What a row does: it opens a page, or shows the form here. */
  readonly pressOf: (request: Request) => PressTarget;
}

/**
 * The hotel forms, a row each (AChecks): the hotel, how far it is, and at the end where the form stands. A bar beside
 * its rules marks the one that is open.
 *
 *   <RequestRows requests={requests.items} chosen={chosen} pressOf={pressOf} />
 */
export function RequestRows({ requests, chosen, pressOf }: RequestRowsProps) {
  return (
    <View testID="requests-table">
      <RowList>
        {requests.map((request) => {
          const isChosen = request.id === chosen?.id;
          return (
            <View key={request.id}>
              {isChosen ? (
                <View
                  className="absolute inset-y-2.5 -left-3 w-1 rounded-full bg-brand"
                  testID="requests-chosen-mark"
                />
              ) : null}
              <ListItem
                tone="plain"
                title={infoRequestHotelName(request)}
                titleLines={3}
                subtitle={requestUnderName(request)}
                trailing={<Standing request={request} />}
                showChevron
                accessibilityLabel={requestRowSummary(request)}
                testID={`request-row-${request.id}`}
                {...pressOf(request)}
                {...(isChosen ? CHOSEN_A11Y : {})}
              />
            </View>
          );
        })}
      </RowList>
    </View>
  );
}
