import type { ReactNode } from "react";

import type { ClientWeddingView, FamilyAfterwards } from "@ampm/core";
import { Band, Button, Link, Photo, Screen, ScreenHeader, Section, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { familyFilesHref, ownWeddingHref } from "@/features/own-weddings/own-wedding.format";
import { ChatCard } from "@/features/portal/home-links";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { AFTER_THAT_DAY, closedLine, untilTitle } from "./after.format";
import { FeedbackPart } from "./feedback-part";
import { KeepThese } from "./keep-these";

export interface AfterPageProps {
  readonly wedding: ClientWeddingView;
  readonly after: FamilyAfterwards;
  /** Which of their weddings, for a family on more than one. */
  readonly choice: ReactNode;
  readonly tabBar?: ReactNode;
}

/** The rest of it, which a closed wedding still has to read. */
function StillHere({ projectId }: { readonly projectId: string }) {
  const link = usePageLink();
  return (
    <Section title="Still here to read">
      <Text className="text-md">
        Your functions, designs, menus and budget are all here to read. Nothing can change now.
      </Text>
      <Link {...link(ownWeddingHref(projectId))} variant="standalone" testID="still-here">
        Look through your wedding
      </Link>
    </Section>
  );
}

/** Until when, and the way to what there is to download. */
function UntilThen({ wedding }: Pick<AfterPageProps, "wedding">) {
  const link = usePageLink();
  if (!wedding.readUntil) return null;
  return (
    <Panel tone="ivory" title={untilTitle(wedding.readUntil, new Date())} testID="read-until">
      <Text>{AFTER_THAT_DAY}</Text>
      <Button
        variant="ink"
        size="lg"
        fullWidth
        className="mt-2"
        {...link(familyFilesHref(wedding.id))}
        testID="read-until-files"
      >
        Go to your files
      </Button>
    </Panel>
  );
}

/**
 * A family's home once AMPM has closed its wedding (AWedClosed, CP-41, D-428): what to keep, what is still there to read,
 * and until which day.
 *
 *   <ClosedPage wedding={wedding} after={after} choice={choice} tabBar={tabBar} />
 */
export function ClosedPage({ wedding, after, choice, tabBar }: AfterPageProps) {
  const { isWide } = useWindowClass();
  return (
    <Screen width="bands" tabBar={tabBar} testID="after-home">
      <Band columnClassName="gap-6 pb-6 pt-5 md:pt-8 lg:pb-11 lg:pt-10">
        {choice}
        <ScreenHeader
          size="hero"
          title="Your wedding is finished"
          subtitle={closedLine(wedding.closedOn)}
        />
      </Band>
      <Photo name="lake" className="h-56 w-full md:h-80 lg:h-96" />
      <Band columnClassName="py-9 lg:pb-18 lg:pt-12">
        <PageColumns
          main={
            <>
              <KeepThese projectId={wedding.id} gallery={after.gallery} />
              <StillHere projectId={wedding.id} />
            </>
          }
          side={
            <>
              <UntilThen wedding={wedding} />
              <FeedbackPart projectId={wedding.id} after={after} />
              {isWide ? null : <ChatCard />}
              <AskAmpmButton
                about={{ projectId: wedding.id }}
                look="link"
                label="Need something? Ask AMPM"
                className="self-start"
              />
            </>
          }
        />
      </Band>
    </Screen>
  );
}
