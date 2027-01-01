import type { ReactNode } from "react";

import { EmptyState, Screen } from "@ampm/ui";

import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { GuestsGate } from "@/features/guests/guests-gate";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { TableLoading } from "@/features/hotels-admin/table-card";

import { HelpQueue } from "./help-queue";

interface BodyProps {
  /** Null while there is no wedding, undefined until the weddings are read. */
  readonly projectId: string | null | undefined;
}

function HelpBody({ projectId }: BodyProps) {
  if (projectId === null) {
    return (
      <EmptyState
        icon="heart"
        title="No wedding yet"
        description="Guests who need help show here once you are on a wedding’s team."
        testID="help-no-wedding"
      />
    );
  }
  if (!projectId) return <TableLoading testID="help-loading" />;
  return <HelpQueue key={projectId} projectId={projectId} />;
}

export interface GuestHelpScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-57, the guests of a wedding who need its team (AGuestHelp, D-370): whom the list does not know, whose link has
 * stopped, and what a household asks, each with who looks after it.
 *
 *   <GuestHelpScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function GuestHelpScreen({ weddingId, tabBar }: GuestHelpScreenProps) {
  const { help } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Guests asking for help"
          weddings={weddings}
          projectId={projectId}
          standing={undefined}
          onWedding={choose}
        />
      }
      testID="guest-help"
    >
      <GuestsGate canOpen={help.canRead} unread={unread} signIn="Sign in to see who needs help">
        <HelpBody projectId={projectId} />
      </GuestsGate>
    </Screen>
  );
}
