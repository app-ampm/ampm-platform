import type { ReactNode } from "react";

import { useAfterwards, useClientFunctions } from "@ampm/api-client";
import type { ClientWeddingView, FamilyAfterwards, MeResponse } from "@ampm/core";
import {
  Artwork,
  Columns,
  Row,
  Screen,
  SectionError,
  Skeleton,
  Stack,
  Text,
  type ScreenProps,
} from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { standingFunctions } from "@/features/own-weddings/family-function.format";
import { AccountAvatar } from "@/features/portal/account-avatar";
import { HomeChatButton } from "@/features/portal/home-chat-button";
import { useWindowClass } from "@/navigation/use-window-class";

import { AccountCard } from "./account-card";
import { AfterHero } from "./after-hero";
import { afterThatDay, howLongItStays, whatItWas } from "./after.format";
import { FeedbackPart } from "./feedback-part";
import { PhotosCard } from "./photos-card";

export interface AfterHomeProps {
  readonly me: MeResponse;
  readonly wedding: ClientWeddingView;
  /** Which of their weddings, for a family on more than one. */
  readonly choice: ReactNode;
  readonly tabBar?: ScreenProps["tabBar"];
}

interface PageProps extends AfterHomeProps {
  readonly after: FamilyAfterwards;
  readonly title: string;
  readonly line: string;
}

/** A closed wedding whose photos came another way has nothing to say of them here. */
const showsPhotos = ({ after, wedding }: Pick<PageProps, "after" | "wedding">): boolean =>
  after.gallery !== null || wedding.status !== "closed";

/** Until when, and where to turn with what is still open: the last words of the page. */
function LastWords({ wedding: { id, readUntil } }: Pick<AfterHomeProps, "wedding">) {
  return (
    <Stack gap={2} testID="after-last-words">
      {readUntil ? <Text tone="muted">{afterThatDay(readUntil)}</Text> : null}
      <Row>
        <AskAmpmButton
          about={{ projectId: id }}
          look="link"
          label="Something still open? Ask AMPM"
        />
      </Row>
    </Stack>
  );
}

function PhonePage(props: PageProps) {
  const { me, wedding, choice, tabBar, after, title, line } = props;
  // The board's own page: while they are asked and nothing else is new, it opens on the question.
  const isTheQuestion = after.isAsked && after.gallery === null;
  return (
    <PicturePage
      sheet="paper"
      picture={<Artwork name="wedding" className="absolute inset-0" />}
      controls={
        <Row justify="between" align="start">
          <AccountAvatar name={me.principal.name} />
          <HomeChatButton />
        </Row>
      }
      tabBar={tabBar}
      testID="after-home"
    >
      {choice}
      {isTheQuestion ? null : (
        <Stack gap={1}>
          <Text variant="display" accessibilityRole="header">
            {title}
          </Text>
          <Text tone="muted">{line}</Text>
        </Stack>
      )}
      {after.gallery ? <PhotosCard gallery={after.gallery} isMain={!after.isAsked} /> : null}
      <FeedbackPart projectId={wedding.id} after={after} />
      <AccountCard projectId={wedding.id} />
      <LastWords wedding={wedding} />
    </PicturePage>
  );
}

function DeskPage({ wedding, choice, after, title, line, ...props }: PageProps) {
  return (
    <Screen width="split" testID="after-home">
      {choice}
      <AfterHero title={title} line={line} />
      <Columns at="md" gap={5}>
        {showsPhotos({ after, wedding, ...props }) ? (
          <PhotosCard gallery={after.gallery} isMain />
        ) : null}
        <AccountCard projectId={wedding.id} />
        <FeedbackPart projectId={wedding.id} after={after} />
      </Columns>
      <LastWords wedding={wedding} />
    </Screen>
  );
}

/**
 * A family's home from the moment AMPM starts closing its wedding (App-After, Portal-After, CP-40, CP-41, D-428): what it
 * was, the photos, what it came to, and once for each of them how it was. All of it to read until AMPM's day, and no longer.
 *
 *   <AfterHome me={me} wedding={wedding} choice={choice} tabBar={tabBar} />
 */
export function AfterHome(props: AfterHomeProps) {
  const { wedding, tabBar } = props;
  const { isWide } = useWindowClass();
  const after = useAfterwards(wedding.id);
  const functions = useClientFunctions(wedding.id).data;
  if (!after.data) {
    return (
      <Screen width="split" tabBar={tabBar} testID="after-home-waiting">
        {after.isError ? (
          <SectionError
            title="Your wedding"
            error={after.error}
            onRetry={() => void after.refetch()}
          />
        ) : (
          <Skeleton className="h-96 w-full rounded-3xl" testID="home-loading" />
        )}
      </Screen>
    );
  }
  const was = whatItWas(wedding, functions && standingFunctions(functions.items).length);
  const page = {
    ...props,
    after: after.data,
    // The names stand on a line of their own, as on the board.
    title: `You did it,\n${wedding.name}`,
    line: `${was} ${howLongItStays(wedding.readUntil)}`,
  };
  return isWide ? <DeskPage {...page} /> : <PhonePage {...page} />;
}
