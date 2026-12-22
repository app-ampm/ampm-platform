import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useClientWedding } from "@ampm/api-client";
import type { ClientWeddingView } from "@ampm/core";
import { Columns, QueryErrorState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { mainWedding, ownWeddingHref, weddingSubtitle, weddingTitle } from "./own-wedding.format";
import { OwnWeddingLoading } from "./own-wedding-loading";
import { useWeddingStops } from "./use-wedding-stops";
import { WeddingChoice } from "./wedding-choice";
import { WeddingFacts } from "./wedding-facts";
import { FamilyList, TeamList } from "./wedding-people-list";
import { WeddingPlacesList } from "./wedding-places-list";
import { WeddingStopNote } from "./wedding-stop-note";

/** Its facts and its places beside its people, once they are here; a wedding that is not theirs is not there. */
function WeddingBody({ projectId }: { readonly projectId: string }) {
  const detail = useClientWedding(projectId);
  const link = usePageLink();
  const goToSignIn = useGoToSignIn();
  if (detail.isPending) return <OwnWeddingLoading />;
  if (detail.isError) {
    return (
      <QueryErrorState
        error={detail.error}
        onRetry={() => void detail.refetch()}
        onSignIn={goToSignIn}
        notFound={{
          title: "This wedding isn’t here",
          description: "The link may be old, or AMPM has taken you off it.",
          action: { label: "Go to your home", ...link("/portal") },
        }}
      />
    );
  }
  const wedding = detail.data;
  return (
    <Columns ratios={[1.25, 1]} gap={5} align="start" testID="own-wedding">
      <Stack gap={5}>
        <WeddingFacts wedding={wedding} />
        <WeddingPlacesList wedding={wedding} />
      </Stack>
      <Stack gap={5}>
        <TeamList wedding={wedding} />
        <FamilyList family={wedding.family} />
      </Stack>
    </Columns>
  );
}

export interface OwnWeddingScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** The one the address names; without it, the first that is not finished. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * The family's own wedding, `/portal/wedding` (CP-21, D-315): when and where it is, the hotels and venues,
 * who at AMPM looks after what, and the family as AMPM has them. Read only: a change is asked for in the
 * chat. Not under way, it says so first.
 *
 *   <OwnWeddingScreen weddings={weddings.data.items} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function OwnWeddingScreen({ weddings, weddingId, tabBar }: OwnWeddingScreenProps) {
  const router = useRouter();
  const stopOf = useWeddingStops();
  const main = mainWedding(weddings);
  const chosenId = weddingId ?? main?.id ?? "";
  const shown = weddings.find(({ id }) => id === chosenId);
  const header = shown ? (
    <ScreenHeader size="display" title={weddingTitle(shown)} subtitle={weddingSubtitle(shown)} />
  ) : (
    <ScreenHeader size="display" title="Your wedding" />
  );
  return (
    <Screen width="split" tabBar={tabBar} header={header} testID="own-wedding-screen">
      <WeddingChoice
        weddings={weddings}
        chosenId={chosenId}
        onChoose={(id) => router.replace(ownWeddingHref(id))}
      />
      <WeddingStopNote stop={shown ? stopOf(shown.id) : null} />
      <WeddingBody projectId={chosenId} />
    </Screen>
  );
}
