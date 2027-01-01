import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { Screen } from "@ampm/ui";

import { ConsoleHeader } from "./console-header";
import { ConsoleQueue, type ConsoleQueueProps } from "./console-queue";

/** One column of the desk's chats, scrolling on its own. */
export function ConsoleColumn({
  children,
  testID,
}: {
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}) {
  return (
    <ScrollView className="w-80 shrink-0 grow-0" contentContainerClassName="pb-8" testID={testID}>
      {children}
    </ScrollView>
  );
}

/**
 * The desk's chats (AConsole): the header over the queue and, beside it, whatever is open. The page itself does not
 * scroll; each column does.
 */
export function ConsoleFrame({
  children,
  ...queue
}: ConsoleQueueProps & { readonly children: ReactNode }) {
  return (
    <Screen width="wide" scroll={false} header={<ConsoleHeader view={queue.view} />}>
      <View className="min-h-0 flex-1 flex-row gap-8" testID="console-columns">
        <ConsoleColumn testID="console-queue-panel">
          <ConsoleQueue {...queue} isBeside />
        </ConsoleColumn>
        {children}
      </View>
    </Screen>
  );
}
