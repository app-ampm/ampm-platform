import type { ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { EmptyState, Screen, useLayoutAt, type PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { ConsoleFrame } from "./console-frame";
import { ConsoleHeader } from "./console-header";
import { ConsoleQueue } from "./console-queue";
import { consoleHref, type ConsoleView } from "./console-address";

/** Beside the queue at a desk until a chat is chosen. */
function NothingOpen() {
  return (
    <View className="min-w-0 flex-1">
      <EmptyState
        icon="message"
        title="Choose a chat"
        description="It opens here, beside who the client is."
        testID="console-none-open"
      />
    </View>
  );
}

/**
 * TW-98, the team's inbox (Admin-Inbox, Team-Inbox; W4 slice 4d, D-223), at `/chat`: who is waiting for
 * AMPM. On a phone and a tablet a chat opens on its own page; from 1024 it opens beside the queue, at
 * its own address in place of this one. The route passes the tab bar.
 */
export function ChatConsoleScreen({
  view,
  words = "",
  tabBar,
}: {
  readonly view: ConsoleView;
  /** Whom the queue is searched for. */
  readonly words?: string;
  readonly tabBar?: ReactNode;
}) {
  const isSplit = useLayoutAt("lg");
  const router = useRouter();
  const link = usePageLink();
  const linkInPlace = (id: string): PageLink => {
    const href = consoleHref(view, id, words);
    return { href, onPress: () => router.replace(href) };
  };
  if (isSplit)
    return (
      <ConsoleFrame view={view} words={words} linkTo={linkInPlace}>
        <NothingOpen />
      </ConsoleFrame>
    );
  return (
    <Screen width="wide" tabBar={tabBar} header={<ConsoleHeader view={view} />}>
      <ConsoleQueue view={view} words={words} linkTo={(id) => link(consoleHref(view, id, words))} />
    </Screen>
  );
}
