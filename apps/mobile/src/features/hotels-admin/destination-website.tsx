import { useUpdateDestination } from "@ampm/api-client";
import { isAppError, type DestinationListItemView } from "@ampm/core";
import { Toggle, useToast } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

export interface DestinationWebsiteProps {
  readonly destination: DestinationListItemView;
  readonly canUpdate: boolean;
}

/**
 * Whether the website lists a place: a switch for a role that may change it, the plain state for anyone else.
 *
 *   <DestinationWebsite destination={goa} canUpdate />
 */
export function DestinationWebsite({ destination, canUpdate }: DestinationWebsiteProps) {
  const toast = useToast();
  const update = useUpdateDestination();
  const { id, name, publicVisible } = destination;
  const testID = `destination-${id}-website`;
  if (!canUpdate) {
    return (
      <StatusMark
        label={publicVisible ? "Yes" : "Not yet"}
        tone={publicVisible ? "success" : "neutral"}
        testID={testID}
      />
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
    <Toggle
      accessibilityLabel={`${name} on the website`}
      value={update.isPending ? update.variables.body.publicVisible === true : publicVisible}
      onValueChange={set}
      testID={testID}
    />
  );
}
