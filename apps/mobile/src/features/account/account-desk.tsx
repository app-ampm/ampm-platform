import { View } from "react-native";

import { useNotificationPreferences, usePortalPlan } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import {
  Avatar,
  Button,
  Card,
  Columns,
  FactList,
  Link,
  Row,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { SentCard } from "@/features/day-phone/sent-card";
import { channelsLine, topicCopy } from "@/features/notifications/preferences.format";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site-links";
import { useSignOut } from "@/navigation/sign-out";
import { hasTeamLook } from "@/navigation/team-look";
import { showsTrialScreens } from "@/navigation/trial-screens";
import { usePageLink } from "@/navigation/use-page-link";

import { contactFacts, personLine, planFacts } from "./account.format";
import { WeddingsCard } from "./weddings-card";

/** Who they are and how AMPM reaches them. */
function You({ me }: { readonly me: MeResponse }) {
  const line = personLine(me);
  return (
    <Panel title="You" testID="person">
      <Row gap={4} align="center">
        <Avatar name={me.principal.name} size="2xl" />
        <View className="min-w-0 flex-1">
          <Text weight="extrabold" className="text-xl">
            {me.principal.name}
          </Text>
          {line ? <Text tone="muted">{line}</Text> : null}
        </View>
      </Row>
      <FactList items={contactFacts(me)} />
    </Panel>
  );
}

/** What AMPM tells them about and how, as it is set now, with the way to change it. */
function TellMeAbout() {
  const link = usePageLink();
  const { data, error, refetch } = useNotificationPreferences();
  if (error)
    return <SectionError title="Tell me about" error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48 w-full rounded-3xl" testID="topics-loading" />;
  return (
    <Panel title="Tell me about" testID="topics">
      <View>
        {data.topics.map(({ topic, channels }, index) => (
          <View key={topic} className={index > 0 ? "border-t border-subtle py-2.5" : "pb-2.5"}>
            <Text weight="bold">{topicCopy(topic).label}</Text>
            <Text tone="muted" className="text-md">
              {channelsLine(channels)}
            </Text>
          </View>
        ))}
      </View>
      <Button
        variant="secondary"
        size="sm"
        {...link("/account/notification-preferences")}
        testID="account-preferences"
      >
        Change what we send you
      </Button>
    </Panel>
  );
}

/** The client's plan, and the page with its receipts. */
function PlanSection({ me }: { readonly me: MeResponse }) {
  const link = usePageLink();
  const { data, error, refetch } = usePortalPlan();
  if (error)
    return <SectionError title="Hotel discovery" error={error} onRetry={() => void refetch()} />;
  if (!data) return null;
  return (
    <Panel title="Hotel discovery" testID="account-plan">
      <FactList items={planFacts(data, me)} />
      <Button variant="secondary" size="sm" {...link("/portal/plan")} testID="account-plan-open">
        Your plan and receipts
      </Button>
    </Panel>
  );
}

/** The two texts, the way to ask for one’s own data, and the way out. */
function SmallPrint({ isClient }: { readonly isClient: boolean }) {
  const signOut = useSignOut();
  return (
    <Card className="flex-row flex-wrap items-center gap-x-6.5 rounded-2xl md:px-6 md:py-4">
      <Link href={PRIVACY_URL} external variant="standalone">
        Privacy
      </Link>
      <Link href={TERMS_URL} external variant="standalone">
        Terms
      </Link>
      {isClient ? (
        <Link href="/portal/chat/new" variant="standalone">
          Ask for my data
        </Link>
      ) : null}
      {showsTrialScreens() ? (
        <Link href="/gallery" variant="standalone">
          Component gallery
        </Link>
      ) : null}
      <Button variant="link" size="sm" onPress={signOut} className="self-center">
        Sign out
      </Button>
    </Card>
  );
}

/** The account from 768 (Portal-Account): the person and their weddings beside what they are told and pay for. */
export function AccountDesk({ me }: { readonly me: MeResponse }) {
  const isClient = me.principal.type === "client";
  // The team's new menu lists the weddings by name; the card has only the role in each.
  const hasWeddingsCard = me.principal.type === "staff" && !hasTeamLook(me);
  return (
    <Columns ratios={[1, 1]} gap={5.5} align="start" testID="account-columns">
      <Stack gap={5.5}>
        <You me={me} />
        <SentCard />
        {isClient ? <PlanSection me={me} /> : null}
        {hasWeddingsCard ? <WeddingsCard memberships={me.memberships} /> : null}
      </Stack>
      <Stack gap={5.5}>
        <TellMeAbout />
        <SmallPrint isClient={isClient} />
      </Stack>
    </Columns>
  );
}
