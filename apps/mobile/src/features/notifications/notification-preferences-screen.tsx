import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useNotificationPreferences, useSetTopicPreference } from "@ampm/api-client";
import type { NotificationPreferences, TopicPreference } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, useToast } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { saveFailure } from "./preferences.format";
import { PushPhoneCard } from "./push/push-phone-card";
import { TopicPreferencesCard } from "./topic-preferences-card";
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
    <>
      {preferences.topics.map((topic) => (
        <TopicPreferencesCard
          key={topic.topic}
          preference={topic}
          busy={setTopic.isPending}
          onChange={change(topic)}
        />
      ))}
    </>
  );
}

/** Loading and error, then the topics and, for a client, the WhatsApp opt-in. */
function PreferencesBody({
  query,
}: {
  readonly query: ReturnType<typeof useNotificationPreferences>;
}) {
  const goToSignIn = useGoToSignIn();
  if (query.isPending) {
    return (
      <Stack gap={3} testID="preferences-loading">
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-lg" />
      </Stack>
    );
  }
  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to change your notifications" }}
      />
    );
  }
  return (
    <Stack gap={4}>
      <TopicList preferences={query.data} />
      <PushPhoneCard />
      {query.data.whatsapp ? <WhatsappOptInCard whatsapp={query.data.whatsapp} /> : null}
    </Stack>
  );
}

/**
 * Notification preferences (CP-39 for clients, the team's list; W2 slice 2c-2, D-212): each topic the
 * person receives, a switch per channel, the mandatory topics locked on; push on the phone in hand
 * (D-246); for a client or demo prospect, the WhatsApp opt-in with its notice. At `/account/notification-preferences`, under More, and from the
 * client's inbox. Every change saves at once and the switches show what the server kept.
 */
export function NotificationPreferencesScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const router = useRouter();
  const query = useNotificationPreferences();
  return (
    <Screen
      width="content"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Notification preferences"
          subtitle="Choose how AMPM tells you about each thing."
          onBack={() => router.back()}
        />
      }
    >
      <PreferencesBody query={query} />
    </Screen>
  );
}
