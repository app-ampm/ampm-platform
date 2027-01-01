import type { ReactNode } from "react";

import { ScreenHeader, Stack, Text } from "@ampm/ui";

import { weddingDays } from "@/features/weddings/weddings.format";

import { GuestWeddingPick } from "./guest-wedding-pick";
import type { GuestWeddings } from "./use-guest-weddings";

export interface GuestPartHeaderProps {
  readonly title: string;
  readonly weddings: GuestWeddings;
  /** One wedding, null for all of them, undefined until the weddings are read. */
  readonly projectId: string | null | undefined;
  /** Where this part stands; undefined until it is read. */
  readonly standing: string | undefined;
  readonly onWedding: (projectId: string | null) => void;
  /** Whether the page can be about all of somebody's weddings at once. */
  readonly canShowEvery?: boolean | undefined;
  /** What can be done on the page: at most one gold button. A fragment, not a `Row`. */
  readonly actions?: ReactNode;
}

/** Whose guests they are, for somebody with one wedding: nothing to choose. */
function OnlyWedding({ weddings }: Pick<GuestPartHeaderProps, "weddings">) {
  const [only, another] = weddings.items;
  if (!only || another) return null;
  return (
    <Text weight="medium" className="text-sm">
      {`${only.name}, ${weddingDays(only)}`}
    </Text>
  );
}

/**
 * The top of every page about guests (AGuests): whose wedding it is over the title, pressed to go to another, then what
 * the page is, where it stands and what can be done there.
 *
 *   <GuestPartHeader title="Rooms" {...{ weddings, projectId, standing }} onWedding={choose} />
 */
export function GuestPartHeader(props: GuestPartHeaderProps) {
  const { title, weddings, projectId, standing, onWedding, canShowEvery = false, actions } = props;
  return (
    <Stack gap={1}>
      <OnlyWedding weddings={weddings} />
      <GuestWeddingPick
        look="line"
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly={!canShowEvery}
      />
      <ScreenHeader title={title} subtitle={standing} actions={actions} />
    </Stack>
  );
}
