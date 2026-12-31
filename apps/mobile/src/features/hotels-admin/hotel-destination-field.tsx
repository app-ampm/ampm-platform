import type { ReactNode } from "react";

import { useStaffDestinations } from "@ampm/api-client";
import type { DestinationView } from "@ampm/core";
import { Button, Select, Skeleton, Stack, Text, type SelectOption } from "@ampm/ui";

import { destinationOption } from "./hotels-admin.format";

/** A labelled slot for the destination field's loading / error / empty states (before the select shows). */
function DestinationSlot({ children }: { readonly children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Text variant="label" tone="primary" className="text-md">
        Place
      </Text>
      {children}
    </Stack>
  );
}

/** The destinations fetch failed: a clear message and a retry (so create is never a silent dead-end). */
function DestinationFetchError({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <DestinationSlot>
      <Text
        variant="bodySmall"
        tone="alert"
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        Could not load the places.
      </Text>
      <Button variant="secondary" size="sm" onPress={onRetry} testID="hotel-destination-retry">
        Try again
      </Button>
    </DestinationSlot>
  );
}

/** No destination exists yet: say so, and offer the way to add one to a role that may. */
function NoDestinations({ onAdd }: { readonly onAdd: (() => void) | undefined }) {
  return (
    <DestinationSlot>
      <Text variant="bodySmall" tone="muted">
        Every hotel belongs to a place. Add one first.
      </Text>
      {onAdd ? (
        <Button
          variant="secondary"
          size="sm"
          icon="map-pin"
          onPress={onAdd}
          testID="hotel-destination-add"
        >
          Add a place
        </Button>
      ) : null}
    </DestinationSlot>
  );
}

/** A destination that may be left out ("" for none), and the words that say so. */
export interface OptionalDestination {
  /** Under the field, and in place of the empty guidance: what happens when none is chosen. */
  readonly helpText: string;
  /** The first option and the placeholder: none chosen. */
  readonly noneLabel: string;
}

export interface DestinationFieldProps {
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly error: string | undefined;
  /** Shown when there is no destination yet: leaves the form for the Destinations screen. */
  readonly onAddDestination?: (() => void) | undefined;
  /** The destination may be left out (an invite, D-281); required otherwise. */
  readonly optional?: OptionalDestination | undefined;
}

/** The picker's options: each destination with its state, led by "none" when it may be left out. */
function placeOptions(
  destinations: readonly DestinationView[],
  optional: OptionalDestination | undefined,
): SelectOption<string>[] {
  const places = destinations.map((item) => ({ value: item.id, label: destinationOption(item) }));
  return optional ? [{ value: "", label: optional.noneLabel }, ...places] : places;
}

/** No destination exists yet and none is needed: say what happens instead, blocking nothing. */
function NoDestinationsYet({ helpText }: { readonly helpText: string }) {
  return (
    <DestinationSlot>
      <Text variant="bodySmall" tone="muted" testID="hotel-destination-none-yet">
        {helpText}
      </Text>
    </DestinationSlot>
  );
}

/**
 * The destination picker over the staff destination list; in a sheet, mount it only while it is open. Each of
 * the four states is distinct: a labelled skeleton, a retryable error, the empty guidance (with the way
 * to Destinations for a role that may add one), then the Select. A hotel's destinationId is a required FK,
 * so a failed fetch must offer a retry rather than block create silently; the required-field error is
 * owned by the Select (announced like any other field's). `optional` (an invite, D-281) leads the options
 * with "none" and, with no destination yet, says what happens instead of asking for one.
 */
export function DestinationField({
  value,
  onChange,
  error,
  onAddDestination,
  optional,
}: DestinationFieldProps) {
  const destinations = useStaffDestinations();
  if (destinations.isPending) {
    return (
      <DestinationSlot>
        <Skeleton className="h-10 w-full" />
      </DestinationSlot>
    );
  }
  if (destinations.isError) {
    return <DestinationFetchError onRetry={() => void destinations.refetch()} />;
  }
  if (destinations.data.length === 0) {
    if (optional) return <NoDestinationsYet helpText={optional.helpText} />;
    return <NoDestinations onAdd={onAddDestination} />;
  }
  return (
    <Select
      label="Place"
      value={value || null}
      options={placeOptions(destinations.data, optional)}
      onChange={onChange}
      placeholder={optional?.noneLabel ?? "Choose a place"}
      sheetTitle="Choose a place"
      searchable={destinations.data.length > 8}
      required={!optional}
      helpText={optional?.helpText}
      errorText={error}
      testID="hotel-destination"
    />
  );
}
