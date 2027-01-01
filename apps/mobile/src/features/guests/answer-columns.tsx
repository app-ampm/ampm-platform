import { useGuests } from "@ampm/api-client";
import type { FunctionHeadcount, GuestListItem } from "@ampm/core";
import { Button, Card, Grid, Icon, Skeleton, Stack, Text } from "@ampm/ui";
import { View } from "react-native";

import { usePageLink } from "@/navigation/use-page-link";

import { guestName, guestsHref, householdHref, householdLine } from "./guests.format";
import { answerParts, type AnswerPart } from "./headcount.format";
import { useGuestPermissions } from "./use-guest-permissions";

/** The first of each answer; the rest are one press away, in the list. */
const SHOWN = 4;

export interface AnswerColumnsProps {
  readonly projectId: string;
  readonly fn: FunctionHeadcount;
}

interface ColumnProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly part: AnswerPart;
}

/** One guest, leading to their household, where an answer is changed. */
function NameTile({ guest }: { readonly guest: GuestListItem }) {
  const link = usePageLink();
  const name = guestName(guest);
  return (
    <Card
      padding="none"
      className="min-h-13 flex-row items-center justify-between gap-3 px-4 py-2.5"
      {...link(householdHref(guest.projectId, guest.household.id))}
      accessibilityLabel={`${name}, ${householdLine(guest.household)}`}
      testID={`answer-${guest.id}`}
    >
      <Text weight="semibold" tone="primary" className="min-w-0 shrink">
        {name}
      </Text>
      <Icon name="arrow-right" size="sm" tone="accent" />
    </Card>
  );
}

/** The first who gave this answer, and the way to the rest of them. */
function Names({ projectId, functionId, part }: ColumnProps) {
  const link = usePageLink();
  const { status, guests: count } = part;
  const guests = useGuests(
    { projectId, functionId, attendance: status, sort: "name", limit: SHOWN },
    { enabled: count > 0 },
  );
  if (count === 0) return <Text tone="muted">Nobody</Text>;
  if (guests.isPending) return <Skeleton className="h-28 w-full" />;
  // The figure over them holds either way, and the list has every name.
  const shown = guests.isError ? [] : guests.items.slice(0, SHOWN);
  const rest = count - shown.length;
  return (
    <Stack gap={2}>
      {shown.map((guest) => (
        <NameTile key={guest.id} guest={guest} />
      ))}
      {rest > 0 ? (
        <Button
          variant="link"
          size="sm"
          className="self-start"
          {...link(guestsHref(projectId, { functionId, attendance: status }))}
          accessibilityLabel={`${part.label}: see all ${count}`}
          testID={`answers-all-${status}`}
        >
          {shown.length === 0 ? "See who" : `${rest} more`}
        </Button>
      ) : null}
    </Stack>
  );
}

function AnswerColumn(props: ColumnProps) {
  const { canOpen } = useGuestPermissions();
  const { status, label, guests } = props.part;
  return (
    <View className="gap-3" testID={`answers-${status}`}>
      <View
        accessible
        accessibilityRole="header"
        aria-level={2}
        accessibilityLabel={`${label}: ${guests}`}
        className="flex-row items-baseline justify-between gap-3 border-t-2 border-brand pt-3"
      >
        <Text weight="semibold" tone="primary">
          {label}
        </Text>
        <Text variant="stat" accessibilityRole="none" className="font-display text-3xl">
          {guests}
        </Text>
      </View>
      {canOpen ? <Names {...props} /> : null}
    </View>
  );
}

/**
 * What everybody who is asked to one function answered, a column for each answer (AAnswers): how many, and the first of
 * them by name. A name opens the household, where the answer is changed as they told it.
 *
 *   <AnswerColumns projectId={projectId} fn={sangeet} />
 */
export function AnswerColumns({ projectId, fn }: AnswerColumnsProps) {
  return (
    <Stack gap={5}>
      <Grid columns={{ base: 1, md: 2, lg: 4 }} gap={5}>
        {answerParts(fn).map((part) => (
          <AnswerColumn key={part.status} projectId={projectId} functionId={fn.id} part={part} />
        ))}
      </Grid>
      <Text tone="muted" className="text-md">
        Open a name to change an answer. It’s saved as told to us, with your name.
      </Text>
    </Stack>
  );
}
