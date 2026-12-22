import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { AboutWedding } from "./about-wedding";
import { mainWedding, weddingSubtitle, weddingTitle } from "./own-wedding.format";
import { OwnWeddingTabs, sectionHref, type OwnWeddingSection } from "./own-wedding-tabs";
import { Programme } from "./programme";
import { SampleNote } from "./sample-note";
import { useWeddingStops } from "./use-wedding-stops";
import { WeddingChoice } from "./wedding-choice";
import { WeddingStopNote } from "./wedding-stop-note";

interface HeaderProps {
  readonly wedding: ClientWeddingView | undefined;
  readonly section: OwnWeddingSection;
}

/** The days and the place, with the parts of the wedding under them on a phone and over them at a desk. */
function Header({ wedding, section }: HeaderProps) {
  const { isWide } = useWindowClass();
  // One that is not theirs has no parts to open: the page says it isn't here.
  if (!wedding) return <ScreenHeader size="display" title="Your wedding" />;
  const tabs = <OwnWeddingTabs projectId={wedding.id} section={section} />;
  return (
    <Stack gap={isWide ? 3 : 4}>
      {isWide ? tabs : null}
      <ScreenHeader
        size="display"
        title={weddingTitle(wedding)}
        subtitle={weddingSubtitle(wedding)}
      />
      {isWide ? null : tabs}
    </Stack>
  );
}

export interface OwnWeddingScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** The one the address names; without it, the first that is not finished. */
  readonly weddingId?: string | undefined;
  readonly section: OwnWeddingSection;
  readonly tabBar?: ReactNode;
}

/**
 * The family's own wedding: its programme at `/portal/wedding` (CP-22, D-316), and what is settled of it at
 * `/portal/wedding/about` (CP-21, D-315). Read only: a change is asked for in the chat. Not under way, it says
 * so first.
 *
 *   <OwnWeddingScreen weddings={items} weddingId={wedding} section="programme" tabBar={<AppTabBar />} />
 */
export function OwnWeddingScreen({ weddings, weddingId, section, tabBar }: OwnWeddingScreenProps) {
  const router = useRouter();
  const stopOf = useWeddingStops();
  const chosenId = weddingId ?? mainWedding(weddings)?.id ?? "";
  const shown = weddings.find(({ id }) => id === chosenId);
  const Section = section === "about" ? AboutWedding : Programme;
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<Header wedding={shown} section={section} />}
      testID="own-wedding-screen"
    >
      <WeddingChoice
        weddings={weddings}
        chosenId={chosenId}
        onChoose={(id) => router.replace(sectionHref(section, id))}
      />
      {shown ? <SampleNote name={shown.name} /> : null}
      <WeddingStopNote stop={shown ? stopOf(shown.id) : null} />
      <Section projectId={chosenId} />
    </Screen>
  );
}
