import { Pressable, View } from "react-native";

import { useUpdateDestination } from "@ampm/api-client";
import { isAppError, type DestinationListItemView } from "@ampm/core";
import {
  Card,
  cn,
  Divider,
  groupFocusRingStyles,
  PhotoPlaceholder,
  Row,
  sceneFor,
  StatusChip,
  Text,
  Toggle,
  useToast,
  pressableRowStyles,
} from "@ampm/ui";

import { destinationPlace, destinationRowSummary, hotelCountLabel } from "./destinations.format";
import { hotelStatusLabel, hotelStatusTone } from "./hotels-admin.format";

/** The website switch for a role that may change it; the plain state in words for anyone else. */
function WebsiteRow({
  destination,
  canUpdate,
}: {
  readonly destination: DestinationListItemView;
  readonly canUpdate: boolean;
}) {
  const toast = useToast();
  const update = useUpdateDestination();
  const { id, name, publicVisible } = destination;
  const isOn = update.isPending ? update.variables.body.publicVisible === true : publicVisible;
  const state = isOn ? "On the website" : "Not on the website";
  if (!canUpdate) {
    return (
      <Text tone="muted" className="text-md" testID={`destination-${id}-website`}>
        {state}
      </Text>
    );
  }
  const set = (value: boolean): void => {
    if (update.isPending) return;
    update.mutate(
      { destinationId: id, body: { publicVisible: value } },
      {
        onSuccess: () =>
          toast.show({
            title: value ? `${name} is on the website` : `${name} is off the website`,
            tone: "success",
          }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not change the website",
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Row gap={3} align="center" justify="between">
      <Text tone="muted" className="shrink text-md">
        {state}
      </Text>
      <Toggle
        accessibilityLabel={`${name} on the website`}
        value={isOn}
        onValueChange={set}
        testID={`destination-${id}-website`}
      />
    </Row>
  );
}

/** The place's drawing, its name and where it is, and how many hotels it has. */
function PlaceFace({ destination }: { readonly destination: DestinationListItemView }) {
  const { name, status, hotelCount } = destination;
  return (
    <>
      <PhotoPlaceholder scene={sceneFor(name)} className="h-32" />
      <View className="gap-1 px-4.5 pb-3 pt-3.5">
        <Row gap={2} align="center" justify="between">
          <Text variant="heading" className="shrink">
            {name}
          </Text>
          {status === "active" ? null : (
            <StatusChip label={hotelStatusLabel(status)} tone={hotelStatusTone(status)} size="sm" />
          )}
        </Row>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {destinationPlace(destination)}
        </Text>
        <Text weight="bold">{hotelCountLabel(hotelCount)}</Text>
      </View>
    </>
  );
}

export interface DestinationCardProps {
  readonly destination: DestinationListItemView;
  /** Opens the place's editor; left out for a role that only reads. */
  readonly onOpen: ((destination: DestinationListItemView) => void) | undefined;
}

/**
 * One place on a paper picture card (Admin-Destinations): its drawing, name, where it is and how many
 * hotels it has, which open its editor for a role that may edit, then whether the website lists it.
 *
 *   <DestinationCard destination={destination} onOpen={edit} />
 */
export function DestinationCard({ destination, onOpen }: DestinationCardProps) {
  const id = `destination-${destination.id}`;
  return (
    <Card tone="paper" padding="none" className="flex-1 overflow-hidden" testID={id}>
      {onOpen ? (
        <Pressable
          onPress={() => onOpen(destination)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${destinationRowSummary(destination)}`}
          className={cn("group flex-1 web:outline-none", pressableRowStyles)}
          testID={`${id}-open`}
        >
          <View className={cn("rounded-t-2xl", groupFocusRingStyles)}>
            <PlaceFace destination={destination} />
          </View>
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={destinationRowSummary(destination)} className="flex-1">
          <PlaceFace destination={destination} />
        </View>
      )}
      <View className="gap-3 px-4.5 pb-4">
        <Divider />
        <WebsiteRow destination={destination} canUpdate={onOpen !== undefined} />
      </View>
    </Card>
  );
}
