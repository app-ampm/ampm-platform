import { View } from "react-native";

import { useGuestHeadcount } from "@ampm/api-client";
import type { FunctionHeadcount, GuestHeadcount } from "@ampm/core";
import { Button, Card, ProgressBar, Text, useLayoutAt } from "@ampm/ui";

import { repliedOf } from "./headcount.format";
import { peopleWords } from "./guests.format";

export interface RepliesBandProps {
  readonly projectId: string;
  /** Shows only those who have still to answer. */
  readonly onQuiet: () => void;
}

/** How many have answered, the one large number of the page. */
function Replied({ people, onQuiet }: Pick<GuestHeadcount, "people"> & { onQuiet: () => void }) {
  const isPhone = !useLayoutAt("md");
  const { replied, invited } = repliedOf(people);
  return (
    <Card
      tone="figure"
      padding="none"
      className="flex-row flex-wrap items-end justify-between gap-3 p-5 md:w-64 md:flex-col md:items-start md:justify-center md:px-7 md:py-6 xl:w-72"
      testID="guests-replied"
    >
      <View
        className="shrink"
        accessible
        accessibilityLabel={`${replied} of ${invited} guests have replied`}
      >
        <Text
          variant="stat"
          accessibilityRole="none"
          className="font-display-semibold text-6xl tabular-nums md:text-6.5xl"
        >
          {replied}
        </Text>
        <Text weight="semibold" className="text-md">
          {`of ${invited} guests have replied`}
        </Text>
      </View>
      {isPhone && people.waiting > 0 ? (
        <Button variant="ink" onPress={onQuiet} testID="guests-quiet">
          See who’s quiet
        </Button>
      ) : null}
    </Card>
  );
}

/** One function: how many come to it, out of those who are asked. */
function OneFunction({ fn: { name, coming, invited } }: { readonly fn: FunctionHeadcount }) {
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${name}: ${peopleWords(coming)} coming of ${invited}`}
      className="min-w-24 flex-1 gap-2 md:min-w-32"
    >
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
        <Text tone="body" className="text-md">
          {name}
        </Text>
        <Text variant="stat" accessibilityRole="none" className="font-display text-3xl md:text-4xl">
          {coming}
        </Text>
      </View>
      {/* The part is read out whole, so the bar has nothing to add. */}
      <View aria-hidden>
        <ProgressBar size="sm" value={invited === 0 ? 0 : coming / invited} />
      </View>
      <Text tone="muted" className="text-sm">
        coming so far
      </Text>
    </View>
  );
}

/**
 * Over the guests of one wedding (AGuests): how many of those who are asked have answered, and how many come to each
 * function so far. Nothing until somebody is asked to a function; the headcount page has the rest.
 *
 *   <RepliesBand projectId={projectId} onQuiet={showThoseToAnswer} />
 */
export function RepliesBand({ projectId, onQuiet }: RepliesBandProps) {
  const headcount = useGuestHeadcount(projectId).data;
  if (!headcount || headcount.people.invited === 0) return null;
  return (
    <View className="gap-2.5 md:flex-row md:gap-0" testID="guests-replies-band">
      <Replied people={headcount.people} onQuiet={onQuiet} />
      <Card
        padding="none"
        role="list"
        className="flex-row flex-wrap items-center gap-x-7 gap-y-5 p-5 md:flex-1 md:px-7 md:py-6"
      >
        {headcount.functions.map((fn) => (
          <OneFunction key={fn.id} fn={fn} />
        ))}
      </Card>
    </View>
  );
}
