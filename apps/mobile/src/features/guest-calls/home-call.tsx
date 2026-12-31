import { Linking } from "react-native";

import { useHousehold, useHouseholdCalls } from "@ampm/api-client";
import { formatNearDay, type Household } from "@ampm/core";
import { Button, SectionError, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { householdHref, LANGUAGE_WORDS } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { firstNameOf } from "@/features/wedding-requests/queue.format";
import { telUrl } from "@/lib/contact-links";
import { usePageLink } from "@/navigation/use-page-link";

import { CallFields, type CallFieldsProps } from "./call-fields";
import { callLines, whomToRing } from "./guest-calls.format";

/** Rings them in the device's own dialler, across the card (ACalls); nothing where there is no number. */
function RingThem({ name, phone }: { readonly name: string; readonly phone: string | null }) {
  const toast = useToast();
  const url = telUrl(phone);
  if (url === null) return null;
  const ring = (): void => {
    Linking.openURL(url).catch(() =>
      toast.show({ title: "This device can’t make calls", tone: "danger" }),
    );
  };
  return (
    <Button
      variant="secondary"
      fullWidth
      onPress={ring}
      accessibilityLabel={`Call ${name}`}
      testID="call-ring"
    >
      {`Call ${firstNameOf(name)}`}
    </Button>
  );
}

/** Whom to ask for, in which language, and the number. */
function Whom({ household }: { readonly household: Household }) {
  const { name, phone } = whomToRing(household);
  const who = name ?? household.name;
  return (
    <Stack gap={4}>
      <Text>
        {`Ask for ${who}, in ${LANGUAGE_WORDS[household.language]}. `}
        <Text weight="semibold" selectable>
          {phone ?? "No number yet"}
        </Text>
      </Text>
      <RingThem name={who} phone={phone} />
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
    <Stack gap={2.5}>
      <Text variant="subheading" accessibilityRole="header">
        Calls so far
      </Text>
      <FactRows
        isNarrow
        items={items.map((call) => ({
          key: call.id,
          label: formatNearDay(call.calledAt, now),
          ...callLines(call, now),
        }))}
        testID="calls-before"
      />
    </Stack>
  );
}

function SeeHousehold({ household: { projectId, id } }: { readonly household: Household }) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(householdHref(projectId, id))}
      className="self-start"
      testID="call-household"
    >
      See the household
    </Button>
  );
}

export interface HomeCallProps extends Omit<CallFieldsProps, "household"> {
  readonly projectId: string;
  readonly householdId: string;
}

/**
 * One home on the phone (ACalls): whom to ask for, then what they say, for whoever writes calls down; and the calls
 * before it.
 *
 *   <HomeCall key={id} projectId={projectId} householdId={id} saveLabel="Save" onSaved={close} />
 */
export function HomeCall({ projectId, householdId, ...fields }: HomeCallProps) {
  const { calls } = useGuestPermissions();
  const household = useHousehold(projectId, householdId);
  if (household.data) {
    return (
      <Stack gap={5}>
        <Whom household={household.data} />
        {calls.canWrite ? (
          <CallFields key={householdId} household={household.data} {...fields} />
        ) : null}
        <CallsBefore household={household.data} />
        <SeeHousehold household={household.data} />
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
