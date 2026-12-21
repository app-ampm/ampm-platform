import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useNotificationPreferences, useSetTopicPreference } from "@ampm/api-client";
import type { NotificationPreferences, TopicPreference } from "@ampm/core";
import {
  Columns,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useToast,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { AccountSection } from "@/features/account/account-section";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { saveFailure } from "./preferences.format";
import { PushPhoneCard } from "./push/push-phone-card";
import { TopicPreferences } from "./topic-preferences";
import { WhatsappOptInCard } from "./whatsapp-opt-in-card";

/** The topics' switches; one change at a time, a refusal said in a toast. */
function TopicList({ preferences }: { readonly preferences: NotificationPreferences }) {
  const setTopic = useSetTopicPreference();
  const toast = useToast();
  const change =
    (topic: TopicPreference) =>
    (channel: TopicPreference["channels"][number]["channel"], enabled: boolean) =>
      setTopic.mutate(
        { topic: topic.topic, channel, enabled },
        { onError: (failure) => toast.show({ title: saveFailure(failure), tone: "danger" }) },
      );
  return (
    <AccountSection title="Tell me about" testID="topics">
      {preferences.topics.map((topic) => (
        <TopicPreferences
          key={topic.topic}
          preference={topic}
          busy={setTopic.isPending}
          onChange={change(topic)}
        />
      ))}
    </AccountSection>
  );
}

/** The topics, the phone in hand and, for a client, the WhatsApp opt-in beside them. */
function Choices({ preferences }: { readonly preferences: NotificationPreferences }) {
  const { whatsapp } = preferences;
  // The team has no WhatsApp and a browser no phone to ring: the topics then have the page to themselves.
  if (!whatsapp)
    return (
      <Stack gap={5.5}>
        <TopicList preferences={preferences} />
        <PushPhoneCard />
      </Stack>
    );
  return (
    <Columns ratios={[1.2, 1]} gap={5.5} align="start">
      <TopicList preferences={preferences} />
      <Stack gap={5.5}>
        <PushPhoneCard />
        <WhatsappOptInCard whatsapp={whatsapp} />
      </Stack>
    </Columns>
  );
}

/** Loading and error, then the choices. */
function PreferencesBody({
  query,
}: {
  readonly query: ReturnType<typeof useNotificationPreferences>;
}) {
  const goToSignIn = useGoToSignIn();
  if (query.isPending) {
    return (
      <Stack gap={4} testID="preferences-loading">
        <Skeleton className="h-96 w-full rounded-3xl" />
      </Stack>
    );
  }
  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to choose what we send you" }}
      />
    );
  }
  return <Choices preferences={query.data} />;
}

/**
 * Notification preferences (CP-39 for clients, the team's list; W2 slice 2c-2, D-212): each topic the
 * person receives, a switch per channel, the mandatory topics locked on; push on the phone in hand
 * (D-246); for a client or demo prospect, the WhatsApp opt-in with its notice. At `/account/notification-preferences`, under More, and from the
 * client's inbox. Every change saves at once and the switches show what the server kept.
 */
export function NotificationPreferencesScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const query = useNotificationPreferences();
  const back = () => router.back();
  return (
    <Screen
      width={query.data?.whatsapp ? "split" : "content"}
      tabBar={tabBar}
      header={
        <Stack gap={3}>
          {isWide ? <BackLink label="Back" onPress={back} /> : null}
          <ScreenHeader
            size={isWide ? "display" : "title"}
            title="What we send you"
            subtitle="Choose how AMPM tells you about each thing."
            onBack={isWide ? undefined : back}
          />
        </Stack>
      }
    >
      <PreferencesBody query={query} />
    </Screen>
  );
}
