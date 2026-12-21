import { View } from "react-native";
import { useRouter } from "expo-router";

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

import { channelsLine, topicCopy } from "@/features/notifications/preferences.format";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site-links";
import { useSignOut } from "@/navigation/sign-out";
import { showsTrialScreens } from "@/navigation/trial-screens";

import { contactFacts, personLine, planFacts } from "./account.format";
import { AccountSection } from "./account-section";
import { WeddingsCard } from "./weddings-card";

/** Who they are and how AMPM reaches them. */
function You({ me }: { readonly me: MeResponse }) {
  const line = personLine(me);
  return (
    <AccountSection title="You" testID="person">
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
    </AccountSection>
  );
}

/** What AMPM tells them about and how, as it is set now, with the way to change it. */
function TellMeAbout() {
  const router = useRouter();
  const { data, error, refetch } = useNotificationPreferences();
  if (error)
    return <SectionError title="Tell me about" error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48 w-full rounded-3xl" testID="topics-loading" />;
  return (
    <AccountSection title="Tell me about" testID="topics">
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
        onPress={() => router.push("/account/notification-preferences")}
        testID="account-preferences"
      >
        Change what we send you
      </Button>
    </AccountSection>
  );
}

/** The client's plan, and the page with its receipts. */
function PlanSection({ me }: { readonly me: MeResponse }) {
  const router = useRouter();
  const { data, error, refetch } = usePortalPlan();
  if (error)
    return <SectionError title="Hotel discovery" error={error} onRetry={() => void refetch()} />;
  if (!data) return null;
  return (
    <AccountSection title="Hotel discovery" testID="account-plan">
      <FactList items={planFacts(data, me)} />
      <Button
        variant="secondary"
        size="sm"
        onPress={() => router.push("/portal/plan")}
        testID="account-plan-open"
      >
        Your plan and receipts
      </Button>
    </AccountSection>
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
  return (
    <Columns ratios={[1, 1]} gap={5.5} align="start" testID="account-columns">
      <Stack gap={5.5}>
        <You me={me} />
        {isClient ? <PlanSection me={me} /> : null}
        {me.principal.type === "staff" ? <WeddingsCard memberships={me.memberships} /> : null}
      </Stack>
      <Stack gap={5.5}>
        <TellMeAbout />
        <SmallPrint isClient={isClient} />
      </Stack>
    </Columns>
  );
}
