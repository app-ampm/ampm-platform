import { useState, type ReactNode } from "react";

import { useGuestHeadcount } from "@ampm/api-client";
import type { FunctionHeadcount } from "@ampm/core";
import {
  EmptyState,
  FilterChip,
  Grid,
  Screen,
  Section,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageFigures } from "@/components/page-figures";
import { GivenNumbersPanel } from "@/features/given-numbers/given-numbers-panel";

import { AnswerColumns } from "./answer-columns";
import { GuestPartGate } from "./guest-part-gate";
import { GuestPartHeader } from "./guest-part-header";
import { NOT_THEIR_GUESTS } from "./guests.format";
import { HeadcountNeedsPanel } from "./headcount-needs-panel";
import {
  answersTitle,
  functionWhenWords,
  plateRows,
  repliesWords,
  shownOf,
} from "./headcount.format";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings } from "./use-guest-weddings";
import { useShownWedding } from "./use-shown-wedding";

interface FunctionsProps {
  readonly projectId: string;
  readonly functions: readonly FunctionHeadcount[];
  /** The function whose answers show; the soonest where none, or none of these, was chosen. */
  readonly shownId: string | null;
  readonly onShow: (functionId: string) => void;
}

/** The functions as chips, each with how many come to it. */
function FunctionChips({ functions, shownId, onShow }: Omit<FunctionsProps, "projectId">) {
  const isPhone = !useLayoutAt("md");
  return (
    <ListTools isRolling={isPhone} testID="headcount-functions">
      {functions.map(({ id, name, coming }) => (
        <FilterChip
          key={id}
          label={name}
          count={coming}
          selected={id === shownId}
          onPress={() => onShow(id)}
          testID={`headcount-show-${id}`}
        />
      ))}
    </ListTools>
  );
}

/** What those who come to the function shown will eat, as a kitchen counts plates. */
function Plates({ fn }: { readonly fn: FunctionHeadcount }) {
  return (
    <Section title="What they eat">
      <PageFigures
        figures={plateRows(fn).map(({ key, label, guests }) => ({
          key,
          value: String(guests),
          note: label,
        }))}
        testID="headcount-plates"
      />
    </Section>
  );
}

/**
 * The answers for one function and what those who come eat, what the hotel was told of each function, then what those who
 * come need, for the few who may read it.
 */
function Functions({ projectId, functions, shownId, onShow }: FunctionsProps) {
  const { needs } = useGuestPermissions();
  const shown = shownOf(functions, shownId);
  if (!shown) {
    return (
      <EmptyState
        icon="calendar"
        title="No functions yet"
        description="Once the wedding has its functions and guests are asked to them, how many come shows here."
        testID="headcount-none"
      />
    );
  }
  return (
    <Stack gap={12}>
      <Stack gap={6}>
        <FunctionChips functions={functions} shownId={shown.id} onShow={onShow} />
        <Text tone="muted">{functionWhenWords(shown)}</Text>
        <AnswerColumns key={shown.id} projectId={projectId} fn={shown} />
      </Stack>
      <Plates fn={shown} />
      <GivenNumbersPanel key={projectId} projectId={projectId} />
      {needs.canRead ? <HeadcountNeedsPanel projectId={projectId} functions={functions} /> : null}
    </Stack>
  );
}

function HeadcountLoading() {
  return (
    <Grid columns={{ base: 1, md: 2, lg: 4 }} gap={5} testID="headcount-loading">
      {["one", "two", "three", "four"].map((key) => (
        <Skeleton key={key} className="h-64 w-full" />
      ))}
    </Grid>
  );
}

export interface HeadcountScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-52, who comes to each function of a wedding (AAnswers, D-359): what everybody answered, the numbers to cook and lay
 * places for, and what those who come need. Every number is counted from the answers as the page opens.
 *
 *   <HeadcountScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function HeadcountScreen({ weddingId, tabBar }: HeadcountScreenProps) {
  const { replies } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const [shownId, setShownId] = useState<string | null>(null);
  const headcount = useGuestHeadcount(projectId ?? "", {
    enabled: Boolean(projectId) && replies.canRead,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title={answersTitle(shownOf(headcount.data?.functions, shownId))}
          {...{ weddings, projectId }}
          standing={headcount.data && repliesWords(headcount.data)}
          onWedding={choose}
        />
      }
    >
      <GuestPartGate
        query={headcount}
        {...{ projectId, unread }}
        canOpen={replies.canRead}
        notTheirs={NOT_THEIR_GUESTS}
        shows="The headcount shows here"
        signIn="Sign in to view the headcount"
        loading={<HeadcountLoading />}
        testID="headcount"
      >
        {({ functions }, id) => (
          <Functions projectId={id} functions={functions} shownId={shownId} onShow={setShownId} />
        )}
      </GuestPartGate>
    </Screen>
  );
}
