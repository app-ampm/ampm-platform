import { useHotelDuplicateHints } from "@ampm/api-client";
import type { HotelDuplicateHint } from "@ampm/core";
import { Button, Icon, Row, Skeleton, Stack, Text, useDebouncedValue } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { hotelStatusLabel, hotelStatusTone } from "../hotels-admin/hotels-admin.format";
import { duplicateHintReasons } from "./info-requests.format";
import { LiveRequestWarning } from "./live-request-warning";

/** A hinted hotel's name and status, where it is, and why it is a hint. */
function HintFacts({ hint }: { readonly hint: HotelDuplicateHint }) {
  const place = [hint.destinationName, hint.website].filter(Boolean).join(", ");
  return (
    <Stack gap={1} className="min-w-0 flex-1">
      <Row className="flex-wrap gap-x-3 gap-y-0.5" align="center">
        <Text weight="semibold" tone="primary">
          {hint.name}
        </Text>
        <StatusMark
          label={hint.deletedAt ? "Removed" : hotelStatusLabel(hint.status)}
          tone={hint.deletedAt ? "neutral" : hotelStatusTone(hint.status)}
        />
      </Row>
      <Text tone="muted" className="text-sm">
        {place}
      </Text>
      <Text className="text-sm">{duplicateHintReasons(hint)}</Text>
    </Stack>
  );
}

/** One hinted hotel, and the way to its record (a deleted hotel has none). */
function HintRow({
  hint,
  onOpenHotel,
}: {
  readonly hint: HotelDuplicateHint;
  readonly onOpenHotel: ((hotelId: string) => void) | undefined;
}) {
  return (
    <Row
      gap={4}
      align="center"
      justify="between"
      className="border-t border-subtle py-3"
      testID={`duplicate-hint-${hint.hotelId}`}
    >
      <HintFacts hint={hint} />
      {onOpenHotel && !hint.deletedAt ? (
        <Button
          variant="link"
          size="sm"
          accessibilityLabel={`Open ${hint.name}`}
          onPress={() => onOpenHotel(hint.hotelId)}
          testID={`duplicate-hint-${hint.hotelId}-open`}
        >
          Open
        </Button>
      ) : null}
    </Row>
  );
}

/** The hinted hotels, strongest first. */
function HintsList({
  hints,
  onOpenHotel,
}: {
  readonly hints: readonly HotelDuplicateHint[];
  readonly onOpenHotel: ((hotelId: string) => void) | undefined;
}) {
  return (
    <Stack gap={3}>
      <Row gap={2.5} align="start">
        <Icon name="alert-circle" tone="accent" size="sm" className="mt-0.5" />
        <Text accessibilityLiveRegion="polite" className="min-w-0 flex-1 text-md">
          {hints.length === 1
            ? "1 hotel in our list may be this one"
            : `${hints.length} hotels in our list may be this one`}
        </Text>
      </Row>
      <RowList>
        {hints.map((hint) => (
          <HintRow key={hint.hotelId} hint={hint} onOpenHotel={onOpenHotel} />
        ))}
      </RowList>
    </Stack>
  );
}

/** The catalogue's hints: the hotels it may already be, or that none matches so far. */
function CatalogueHints({
  hints,
  onOpenHotel,
}: {
  readonly hints: readonly HotelDuplicateHint[];
  readonly onOpenHotel: ((hotelId: string) => void) | undefined;
}) {
  if (hints.length === 0) {
    return (
      <Row gap={2.5} align="center">
        <Icon name="check" tone="accent" size="sm" />
        <Text accessibilityLiveRegion="polite" className="min-w-0 flex-1 text-md">
          No hotel in our list matches so far.
        </Text>
      </Row>
    );
  }
  return <HintsList hints={hints} onOpenHotel={onOpenHotel} />;
}

function HintsBody({
  hints,
  onOpenHotel,
}: {
  readonly hints: ReturnType<typeof useHotelDuplicateHints>;
  readonly onOpenHotel: ((hotelId: string) => void) | undefined;
}) {
  if (hints.isError) {
    return (
      <Row gap={2} align="center" wrap>
        <Text variant="bodySmall" tone="alert" accessibilityRole="alert">
          Could not check our list for this hotel.
        </Text>
        <Button variant="link" size="sm" onPress={() => void hints.refetch()}>
          Try again
        </Button>
      </Row>
    );
  }
  if (!hints.data)
    return <Skeleton className="h-12 w-full rounded-md" testID="duplicate-hints-loading" />;
  return (
    <Stack gap={5}>
      <LiveRequestWarning requests={hints.data.liveRequests} />
      <CatalogueHints hints={hints.data.hints} onOpenHotel={onOpenHotel} />
    </Stack>
  );
}

export interface DuplicateHintsProps {
  /** The proposed name and website as typed; asked after a pause in typing. */
  readonly name: string;
  readonly webAddress: string;
  /** The destination chosen ("" for none yet): it narrows the live invites of the same name to it (D-281). */
  readonly destinationId: string;
  /** Leaves the sheet for a hinted hotel's record; a deleted hotel has none to open. */
  readonly onOpenHotel?: ((hotelId: string) => void) | undefined;
}

/**
 * The catalogue hotels a proposed new hotel may already be (D-188 §3 and §7), as the name and the website
 * are typed, after a pause: the same name or another of its names, the same web address or host, deleted
 * hotels included (their web address stays taken). A host several hotels share is weak evidence and says
 * so. A live invite of the same name, in the place chosen or naming none yet, or anywhere while no place
 * is chosen, is a warning above them (D-192, D-281).
 * Nothing shows until a name or an address has three characters.
 *
 *   <DuplicateHints name={draft.proposedName} webAddress={draft.proposedWebAddress}
 *     destinationId={draft.proposedDestinationId} onOpenHotel={open} />
 */
export function DuplicateHints({
  name,
  webAddress,
  destinationId,
  onOpenHotel,
}: DuplicateHintsProps) {
  const settledName = useDebouncedValue(name.trim());
  const settledAddress = useDebouncedValue(webAddress.trim());
  const hints = useHotelDuplicateHints({
    name: settledName,
    webAddress: settledAddress,
    destinationId,
  });
  // Idle with no answer: nothing typed reads as a name or an address yet.
  if (hints.fetchStatus === "idle" && !hints.data && !hints.isError) return null;
  return (
    <Stack gap={2.5} testID="duplicate-hints">
      <Text variant="subheading" accessibilityRole="header">
        Already in our list?
      </Text>
      <HintsBody hints={hints} onOpenHotel={onOpenHotel} />
    </Stack>
  );
}
