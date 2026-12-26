import { useHousehold, useHouseholdCalls } from "@ampm/api-client";
import { formatDay, type Household } from "@ampm/core";
import { Button, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { FactRows } from "@/components/fact-rows";
import { householdHref, LANGUAGE_WORDS } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { CallFields, type CallFieldsProps } from "./call-fields";
import { callLines, whomToRing } from "./guest-calls.format";

/** Whom to ask for, the number, and the language they read; and the way to their page. */
function Whom({ household }: { readonly household: Household }) {
  const link = usePageLink();
  const { name, phone } = whomToRing(household);
  return (
    <Stack gap={1.5}>
      <Row gap={3} justify="between">
        <Text className="min-w-0 flex-1">
          {`Ask for ${name ?? household.name}. `}
          <Text weight="bold" selectable>
            {phone ?? "No number yet"}
          </Text>
          {`. They read ${LANGUAGE_WORDS[household.language]}.`}
        </Text>
        <RingButton name={name ?? household.name} phone={phone} testID="call-ring" />
      </Row>
      <Button
        variant="link"
        size="sm"
        {...link(householdHref(household.projectId, household.id))}
        className="self-start"
        testID="call-household"
      >
        See the household
      </Button>
    </Stack>
  );
}

/** The calls before this one; nothing while there are none. */
function CallsBefore({ household }: { readonly household: Household }) {
  const calls = useHouseholdCalls(household.projectId, household.id);
  const items = calls.data?.items ?? [];
  if (items.length === 0) return null;
  const now = new Date();
  return (
    <Stack gap={1.5}>
      <Text variant="label">Calls so far</Text>
      <FactRows
        items={items.map((call) => ({
          key: call.id,
          label: formatDay(call.calledAt),
          ...callLines(call, now),
        }))}
        testID="calls-before"
      />
    </Stack>
  );
}

export interface HomeCallProps extends Omit<CallFieldsProps, "household"> {
  readonly projectId: string;
  readonly householdId: string;
}

/**
 * One home on the phone (Admin-Calls): whom to ask for, then what they say, for whoever writes calls down; and the calls
 * before it.
 *
 *   <HomeCall key={id} projectId={projectId} householdId={id} saveLabel="Save" onSaved={close} />
 */
export function HomeCall({ projectId, householdId, ...fields }: HomeCallProps) {
  const { calls } = useGuestPermissions();
  const household = useHousehold(projectId, householdId);
  if (household.data) {
    return (
      <Stack gap={4.5}>
        <Whom household={household.data} />
        {calls.canWrite ? (
          <CallFields key={householdId} household={household.data} {...fields} />
        ) : null}
        <CallsBefore household={household.data} />
      </Stack>
    );
  }
  if (household.isError) {
    return (
      <SectionError
        title="This household"
        error={household.error}
        onRetry={() => void household.refetch()}
      />
    );
  }
  return <Skeleton className="h-72 w-full" testID="call-loading" />;
}
