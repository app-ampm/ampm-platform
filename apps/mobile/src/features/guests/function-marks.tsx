import { View } from "react-native";

import type { AttendanceStatus, GuestFunction, GuestInvited } from "@ampm/core";
import { cn, Icon, Row, Text, type IconName } from "@ampm/ui";

import { ANSWER_WORDS } from "./replies.format";

/** What a mark is: `maybe` and `unasked` have their word, as a third and a fourth shape would have to be learnt. */
const ICONS: Readonly<Partial<Record<AttendanceStatus, IconName>>> = {
  attending: "check",
  not_attending: "minus",
};

/** Asked, and no answer yet. */
function Ring() {
  return <View className="h-3 w-3 rounded-full border-1.5 border-field-edge" />;
}

function Mark({ status }: { readonly status: AttendanceStatus }) {
  const icon = ICONS[status];
  if (icon)
    return <Icon name={icon} size="sm" tone={status === "attending" ? "accent" : "muted"} />;
  if (status === "no_response") return <Ring />;
  return <Text className="text-sm">{ANSWER_WORDS[status]}</Text>;
}

export interface FunctionMarkProps {
  readonly functionId: string;
  readonly invitedTo: readonly GuestInvited[];
}

/**
 * What a guest answered for one function, as one mark in its column (AGuests); nothing where they are not asked to it.
 *
 *   <FunctionMark functionId={haldi.id} invitedTo={guest.invitedTo} />
 */
export function FunctionMark({ functionId, invitedTo }: FunctionMarkProps) {
  const status = invitedTo.find((one) => one.functionId === functionId)?.status;
  const words = status ? ANSWER_WORDS[status] : "Not asked";
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={words} className="self-start">
      {status ? <Mark status={status} /> : null}
    </View>
  );
}

const LEGEND: readonly { readonly status: AttendanceStatus; readonly words: string }[] = [
  { status: "attending", words: "Coming" },
  { status: "not_attending", words: "Can’t come" },
  { status: "no_response", words: "No answer yet" },
];

/** What the marks in the table mean, under it. An empty cell is a function they are not asked to. */
export function MarksLegend({ className }: { readonly className?: string | undefined }) {
  return (
    <Row gap={5} wrap className={cn(className)} testID="guests-legend">
      {LEGEND.map(({ status, words }) => (
        <Row key={status} gap={2} align="center">
          <Mark status={status} />
          <Text tone="muted" className="text-sm">
            {words}
          </Text>
        </Row>
      ))}
    </Row>
  );
}

/** From this many the names of the functions no longer fit over their marks. */
const MOST_IN_COLUMNS = 4;

/** The functions that have a column each; none while they are too many, and words say it instead. */
export const functionsInColumns = <Fn extends Pick<GuestFunction, "id" | "name">>(
  functions: readonly Fn[] | undefined,
): readonly Fn[] => (functions && functions.length <= MOST_IN_COLUMNS ? functions : []);
