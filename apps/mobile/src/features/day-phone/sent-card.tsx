import { View } from "react-native";

import {
  useIsOnline,
  usePhoneStanding,
  useSeenNotTaken,
  type PhoneStanding,
} from "@ampm/api-client";
import { formatMoment } from "@ampm/core";
import { Icon, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { DayButton } from "@/features/wedding-day/day-button";

import { NotTakenRows, WaitingRows } from "./change-rows";
import { sinceWords } from "./change-words";

/** The most telling thing about the list: what wasn't taken, then what waits, then that nothing does. */
function headingOf({ waiting, notTaken }: PhoneStanding, isOnline: boolean): string {
  if (notTaken.length > 0) {
    return notTaken.length === 1
      ? "One update wasn’t taken"
      : `${notTaken.length} updates weren’t taken`;
  }
  if (waiting.length === 0) return "Everything is sent";
  const count = waiting.length === 1 ? "One update" : `${waiting.length} updates`;
  if (isOnline) return `${count} on the way`;
  return waiting.length === 1 ? `${count} waits for a signal` : `${count} wait for a signal`;
}

/** What AMPM didn't take while its maker wasn't looking, why, and that they have read it. */
function NotTaken({ notTaken }: Pick<PhoneStanding, "notTaken">) {
  const seen = useSeenNotTaken();
  if (notTaken.length === 0) return null;
  return (
    <View className="items-start gap-4" testID="not-taken">
      <View className="self-stretch">
        <NotTakenRows notTaken={notTaken} now={new Date()} />
      </View>
      <DayButton
        variant="secondary"
        loading={seen.isPending}
        onPress={() => seen.mutate(notTaken.map(({ id }) => id))}
        testID="not-taken-seen"
      >
        I’ve read it
      </DayButton>
    </View>
  );
}

/**
 * What was done on this phone and hasn't reached AMPM, what AMPM didn't take, and how long its owner stays signed in
 * (Team-More, AC-33.6, D-415). Nothing in a browser, for a client, or while the wedding day is switched off.
 *
 *   <SentCard />
 */
export function SentCard() {
  const isOnline = useIsOnline();
  const standing = usePhoneStanding();
  if (standing === null) return null;
  const { waiting, notTaken, heardAt, signInEndsAt } = standing;
  const isSettled = waiting.length === 0 && notTaken.length === 0;
  const signIn =
    signInEndsAt &&
    `You stay signed in until ${formatMoment(signInEndsAt)}, as long as you use the app.`;
  return (
    <Panel
      title={headingOf(standing, isOnline)}
      trailing={isSettled ? <Icon name="cloud-check" tone="accent" /> : undefined}
      className="gap-4"
      testID="sent-card"
    >
      <View className="gap-1">
        <Text className="text-md">{`Last heard from AMPM: ${sinceWords(heardAt, new Date())}`}</Text>
        {signIn ? (
          <Text tone="muted" className="text-sm">
            {signIn}
          </Text>
        ) : null}
      </View>
      <NotTaken notTaken={notTaken} />
      {waiting.length > 0 ? <WaitingRows waiting={waiting} now={new Date()} /> : null}
    </Panel>
  );
}
