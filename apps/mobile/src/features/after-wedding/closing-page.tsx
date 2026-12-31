import { Fragment } from "react";
import { View } from "react-native";

import { Columns, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { ChatCard } from "@/features/portal/home-links";
import { useWindowClass } from "@/navigation/use-window-class";

import { AccountCard } from "./account-card";
import { whenItWas } from "./after.format";
import type { AfterPageProps } from "./closed-page";
import { FeedbackPart } from "./feedback-part";
import { PhotosCard } from "./photos-card";

/** The parts of the page: beside each other at a desk, and on a phone what is new or asked before the account. */
function Parts({ wedding, after }: Pick<AfterPageProps, "wedding" | "after">) {
  const isStacked = !useLayoutAt("lg");
  const { isWide } = useWindowClass();
  const photos = <PhotosCard gallery={after.gallery} isMain={!after.isAsked} />;
  const account = <AccountCard projectId={wedding.id} />;
  const told = <FeedbackPart projectId={wedding.id} after={after} />;
  const ask = (
    <AskAmpmButton
      about={{ projectId: wedding.id }}
      look="link"
      label="Something still open? Ask AMPM"
      className="self-start"
    />
  );
  if (isStacked) {
    // The question comes first while the photos are still to come.
    const order = after.gallery ? [photos, told, account] : [told, photos, account];
    return (
      <View className="gap-6">
        {order.map((part, index) => (
          <Fragment key={index}>{part}</Fragment>
        ))}
        {isWide ? null : <ChatCard />}
        {ask}
      </View>
    );
  }
  return (
    <Columns gap={12} align="start">
      <View className="gap-12">
        {photos}
        {account}
      </View>
      <View className="gap-6">
        {told}
        {ask}
      </View>
    </Columns>
  );
}

/**
 * A family's home while AMPM is closing its wedding (AFeedback, CP-40, D-428): the photos, what it came to, and once for
 * each of them how it was.
 *
 *   <ClosingPage wedding={wedding} after={after} choice={choice} tabBar={tabBar} />
 */
export function ClosingPage({ wedding, after, choice, tabBar }: AfterPageProps) {
  const { isWide } = useWindowClass();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          // The names stand on a line of their own on a phone.
          title={`You did it,${isWide ? " " : "\n"}${wedding.name}`}
          subtitle={whenItWas(wedding)}
        />
      }
      testID="after-home"
    >
      {choice}
      <Parts wedding={wedding} after={after} />
    </Screen>
  );
}
