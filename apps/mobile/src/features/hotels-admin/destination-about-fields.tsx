import { Input } from "@ampm/ui";

import type { DestinationDraft, DestinationErrors } from "./destinations.form";

/**
 * When to go and how to get there (W5 slice 5b): the client reads both under the destination's About
 * (CP-03). Optional, plain text, each up to 2,000 characters.
 */
export function DestinationAboutFields({
  draft,
  patch,
  errors,
}: {
  readonly draft: DestinationDraft;
  readonly patch: (next: Partial<DestinationDraft>) => void;
  readonly errors: DestinationErrors;
}) {
  return (
    <>
      <Input
        label="When to go"
        helpText="Clients read this: the best months, and the weather then."
        value={draft.bestSeason}
        onChangeText={(bestSeason) => patch({ bestSeason })}
        errorText={errors.bestSeason}
        placeholder="e.g. October to March, cool and dry"
        multiline
        testID="destination-best-season"
      />
      <Input
        label="Getting there"
        helpText="Clients read this: the nearest airport and station, and the time by road."
        value={draft.gettingThere}
        onChangeText={(gettingThere) => patch({ gettingThere })}
        errorText={errors.gettingThere}
        placeholder="e.g. Fly to Udaipur, then 30 minutes by road"
        multiline
        testID="destination-getting-there"
      />
    </>
  );
}
