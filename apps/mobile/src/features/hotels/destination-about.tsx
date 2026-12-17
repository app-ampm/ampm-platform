import type { UseQueryResult } from "@tanstack/react-query";

import type { DestinationDetailView } from "@ampm/core";
import { QueryErrorState, Skeleton, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { HelpMeChooseButton } from "./hotel-actions";
import { HotelSectionCard } from "./hotel-section-card";

/** What the About says when AMPM has written nothing under a heading yet. */
const NOT_YET = "AMPM has not written this yet. Ask us in chat and we will tell you.";

/** One heading of the About: its text, or the plain "not yet" line. */
function AboutSection({
  title,
  text,
  testID,
}: {
  title: string;
  text: string | null;
  testID: string;
}) {
  return (
    <HotelSectionCard title={title} testID={testID}>
      <Text tone={text ? "body" : "muted"}>{text ?? NOT_YET}</Text>
    </HotelSectionCard>
  );
}

/**
 * A destination's About (CP-03, W5 slice 5b): the description, when to go and how to get there, as AMPM's
 * Hotel team wrote them, and how many hotels the client can open there. Loading, failure (with sign-in when
 * the session ended) and a destination out of reach each show their own state.
 */
export function DestinationAbout({
  about,
}: {
  readonly about: UseQueryResult<DestinationDetailView>;
}) {
  const goToSignIn = useGoToSignIn();
  if (about.isPending) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (about.isError) {
    return (
      <QueryErrorState
        error={about.error}
        onRetry={() => void about.refetch()}
        onSignIn={goToSignIn}
      />
    );
  }
  const { id, name, description, bestSeason, gettingThere, hotelCount } = about.data;
  return (
    <Stack gap={4} testID="destination-about">
      <AboutSection
        title={`About ${name}`}
        text={description}
        testID="destination-about-description"
      />
      <AboutSection title="When to go" text={bestSeason} testID="destination-about-season" />
      <AboutSection title="Getting there" text={gettingThere} testID="destination-about-travel" />
      <Text tone="muted">
        {hotelCount === 1
          ? "1 hotel you can open here."
          : `${hotelCount} hotels you can open here.`}
      </Text>
      <HelpMeChooseButton destinationId={id} />
    </Stack>
  );
}
