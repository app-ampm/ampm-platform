import { useState } from "react";
import { Pressable, View } from "react-native";

import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, Text } from "@ampm/ui";

import { GiveRequestSheet } from "./give-request-sheet";
import { TakeRequestButton } from "./take-request-button";

export interface RequestHolderProps {
  readonly request: StaffClientRequestDetail;
}

const holderOf = ({ takenBy }: StaffClientRequestDetail): string => takenBy?.name ?? "Nobody yet";

/** Somebody else has it, and the reader may take it over. */
export function TakeOver({ request }: RequestHolderProps) {
  if (!request.can.canTake || request.takenBy === null) return null;
  return <TakeRequestButton request={request} variant="link" size="sm" />;
}

/**
 * Who has the request, as a field of the answer that opens the choice of who gets it next (AReqTeam's "Who has it"),
 * with taking it over under it.
 *
 *   {request.can.canGive ? <HolderField request={request} /> : null}
 */
export function HolderField({ request }: RequestHolderProps) {
  const [isGiving, setIsGiving] = useState(false);
  const holder = holderOf(request);
  return (
    <View className="gap-2">
      <Text variant="label" tone="primary" className="text-md">
        Who has it
      </Text>
      <Pressable
        onPress={() => setIsGiving(true)}
        accessibilityRole="button"
        accessibilityLabel={`Who has it: ${holder}. Give it to someone`}
        className={cn(
          "min-h-12.5 flex-row items-center gap-3 rounded border-1.5 border-field-line bg-field px-4",
          focusRingStyles,
        )}
        testID="request-give"
      >
        <Text
          weight={request.takenBy ? "semibold" : "medium"}
          tone={request.takenBy ? "onField" : "onFieldMuted"}
          numberOfLines={1}
          className="flex-1"
        >
          {holder}
        </Text>
        <Icon name="chevron-down" tone="onFieldMuted" />
      </Pressable>
      <TakeOver request={request} />
      <GiveRequestSheet request={request} open={isGiving} onClose={() => setIsGiving(false)} />
    </View>
  );
}

/** What stands beside "Who has it" among the facts, where there is no answer to write: passing it on, or taking it over. */
export function HolderActions({ request }: RequestHolderProps) {
  const [isGiving, setIsGiving] = useState(false);
  return (
    <>
      {request.can.canGive ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => setIsGiving(true)}
          accessibilityLabel="Give it to someone"
          testID="request-give"
        >
          Change
        </Button>
      ) : null}
      <TakeOver request={request} />
      <GiveRequestSheet request={request} open={isGiving} onClose={() => setIsGiving(false)} />
    </>
  );
}
