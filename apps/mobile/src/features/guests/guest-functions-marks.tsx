import { View } from "react-native";

import type { GuestFunction, GuestInvited } from "@ampm/core";
import { cn, FunctionMark, Row, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { askedWords } from "./guests.format";

/** More than these are counted, so a row stays one line. */
const MARKS_MAX = 6;

export interface GuestFunctionsMarksProps {
  readonly invitedTo: readonly GuestInvited[];
  /** Every function of the wedding: those the guest is not asked to are drawn faint. Left out over many weddings. */
  readonly functions?: readonly GuestFunction[] | undefined;
  /** Smaller, for a phone's rows. */
  readonly isSmall?: boolean | undefined;
}

/**
 * What a guest is asked to, as one small arch for each function (Admin-Guests). The row says their names aloud.
 *
 *   <GuestFunctionsMarks invitedTo={guest.invitedTo} functions={options.functions} />
 */
export function GuestFunctionsMarks(props: GuestFunctionsMarksProps) {
  const { invitedTo, functions, isSmall = false } = props;
  if (invitedTo.length === 0) return <Text tone="muted">None yet</Text>;
  const asked = new Set(invitedTo.map(({ functionId }) => functionId));
  const all = functions ?? invitedTo.map(({ functionId: id, kind }) => ({ id, kind }));
  const shown = all.slice(0, MARKS_MAX);
  const more = all.slice(MARKS_MAX).filter(({ id }) => asked.has(id)).length;
  return (
    <View accessible accessibilityLabel={askedWords(invitedTo)}>
      <Row gap={1}>
        {shown.map(({ id, kind }) => (
          <FunctionMark
            key={id}
            of={functionLook({ key: kind }).colour}
            size={isSmall ? "sm" : "lg"}
            className={cn(asked.has(id) ? "" : "opacity-25")}
            testID={asked.has(id) ? `asked-${id}` : `not-asked-${id}`}
          />
        ))}
        {more > 0 ? (
          <Text tone="muted" className="text-md">
            +{more}
          </Text>
        ) : null}
      </Row>
    </View>
  );
}
