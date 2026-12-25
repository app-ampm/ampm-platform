import { useState, type ReactNode } from "react";

import { useGuestHelpCounts, useMe } from "@ampm/api-client";
import type { GuestHelpCounts, GuestHelpView } from "@ampm/core";
import { EmptyState, FilterChip, Screen, ScreenHeader, ScrollRow, Skeleton, Stack } from "@ampm/ui";

import { GuestWeddingPick } from "@/features/guests/guest-wedding-pick";
import { GUESTS_OFF, NOT_THEIR_GUESTS } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { useWindowClass } from "@/navigation/use-window-class";

import { HELP_VIEWS, helpTitle } from "./guest-help.format";
import { HelpQueue } from "./help-queue";

interface HeaderProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string | undefined;
  readonly counts: GuestHelpCounts | undefined;
  readonly view: GuestHelpView;
  readonly onView: (view: GuestHelpView) => void;
  readonly onWedding: (projectId: string | null) => void;
}

/** How many wait, whose wedding, and which of them to look at. */
function HelpHeader({ weddings, projectId, counts, view, onView, onWedding }: HeaderProps) {
  const { isWide } = useWindowClass();
  const only = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader title={helpTitle(counts)} subtitle={only} />
      <GuestWeddingPick
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly
        className={isWide ? "w-72" : "w-full"}
      />
      {projectId ? (
        <ScrollRow
          bleeds
          contentClassName="gap-2"
          accessibilityLabel="Which guests"
          testID="help-views"
        >
          {HELP_VIEWS.map((option) => (
            <FilterChip
              key={option.view}
              label={option.label}
              count={counts && option.count?.(counts)}
              selected={option.view === view}
              onPress={() => onView(option.view)}
              testID={`help-view-${option.view}`}
            />
          ))}
        </ScrollRow>
      ) : null}
    </Stack>
  );
}

interface BodyProps {
  /** Null while there is no wedding, undefined until the weddings are read. */
  readonly projectId: string | null | undefined;
  readonly view: GuestHelpView;
}

function HelpBody({ projectId, view }: BodyProps) {
  const { isOff, help } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  if (isMeKnown && !help.canRead) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIR_GUESTS)} testID="guests-off" />;
  }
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
  if (!projectId) return <Skeleton className="h-96 w-full rounded-3xl" testID="help-loading" />;
  return <HelpQueue key={projectId} projectId={projectId} view={view} />;
}

export interface GuestHelpScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-57, the guests of a wedding who need its team (Admin-GuestHelp, D-370): whom the list does not know, whose link has
 * stopped, and what a household asks, each with who looks after it.
 *
 *   <GuestHelpScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function GuestHelpScreen({ weddingId, tabBar }: GuestHelpScreenProps) {
  const [view, setView] = useState<GuestHelpView>("open");
  const { help } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  const counts = useGuestHelpCounts(projectId ?? "", {
    enabled: Boolean(projectId) && help.canRead,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HelpHeader
          weddings={weddings}
          projectId={(help.canRead && projectId) || undefined}
          counts={counts.data}
          view={view}
          onView={setView}
          onWedding={choose}
        />
      }
      testID="guest-help"
    >
      <HelpBody projectId={projectId} view={view} />
    </Screen>
  );
}
