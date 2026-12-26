import { View } from "react-native";

import {
  useIsOnline,
  usePhoneStanding,
  useSeenNotTaken,
  type PhoneStanding,
} from "@ampm/api-client";
import { formatMoment } from "@ampm/core";
import { Button, FactList, Icon, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { changeLine, sinceWords } from "./change-words";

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
  const now = new Date();
  if (notTaken.length === 0) return null;
  return (
    <View className="gap-3" testID="not-taken">
      <FactList items={notTaken.map((each) => changeLine(each, now, each.message))} />
      <Button
        variant="secondary"
        loading={seen.isPending}
        onPress={() => seen.mutate(notTaken.map(({ id }) => id))}
        testID="not-taken-seen"
      >
        I’ve read it
      </Button>
    </View>
  );
}

function Waiting({ waiting }: Pick<PhoneStanding, "waiting">) {
  const now = new Date();
  if (waiting.length === 0) return null;
  return (
    <View testID="waiting-changes">
      <FactList items={waiting.map((each) => changeLine(each, now))} />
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
  return (
    <Panel
      title={headingOf(standing, isOnline)}
      tone={isSettled ? "peacock" : "paper"}
      trailing={<Icon name={isSettled ? "cloud-check" : "clock"} />}
      testID="sent-card"
    >
      <View>
        <Text weight="semibold">{`Last heard from AMPM: ${sinceWords(heardAt, new Date())}`}</Text>
        {signInEndsAt ? (
          <Text tone="muted">{`You stay signed in until ${formatMoment(signInEndsAt)}, as long as you use the app.`}</Text>
        ) : null}
      </View>
      <NotTaken notTaken={notTaken} />
      <Waiting waiting={waiting} />
    </Panel>
  );
}
