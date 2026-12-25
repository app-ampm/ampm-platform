import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, FilterChip, Screen, ScreenHeader, ScrollRow, Skeleton, Stack } from "@ampm/ui";

import { GuestWeddingPick } from "@/features/guests/guest-wedding-pick";
import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { useWindowClass } from "@/navigation/use-window-class";

import { LINKS_VIEWS, linksViewOf, type LinksView } from "./guest-links.format";
import { HouseholdLinks } from "./household-links";
import { MessagesPanel } from "./messages-panel";
import { SharedLinks } from "./shared-links";

const NOT_THEIRS = {
  icon: "lock",
  title: "Not available for your role",
  description: "The RSVP team, the Project Manager and the Super Admin look after the links.",
} as const;

interface HeaderProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string | undefined;
  readonly view: LinksView;
  readonly onView: (view: LinksView) => void;
  readonly onWedding: (projectId: string | null) => void;
}

/** Whose wedding, and which of its links or messages to look at. */
function LinksHeader({ weddings, projectId, view, onView, onWedding }: HeaderProps) {
  const { isWide } = useWindowClass();
  const { messages } = useGuestPermissions();
  const views = LINKS_VIEWS.filter(({ isMessages }) => !isMessages || messages.canRead);
  const only = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader title="Links" subtitle={only} />
      <GuestWeddingPick
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly
        className={isWide ? "w-72" : "w-full"}
      />
      {projectId ? (
        <ScrollRow bleeds contentClassName="gap-2" accessibilityLabel="What to look at">
          {views.map((option) => (
            <FilterChip
              key={option.view}
              label={option.label}
              selected={option.view === view}
              onPress={() => onView(option.view)}
              testID={`links-${option.view}`}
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
  readonly view: LinksView;
}

function LinksBody({ projectId, view }: BodyProps) {
  const { isOff, links } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  if (isMeKnown && !links.canRead) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIRS)} testID="links-not-theirs" />;
  }
  if (projectId === null) {
    return (
      <EmptyState
        icon="heart"
        title="No wedding yet"
        description="The links show here once you are on a wedding’s team."
        testID="links-no-wedding"
      />
    );
  }
  if (!projectId) return <Skeleton className="h-96 w-full rounded-3xl" testID="links-loading" />;
  if (view === "shared") return <SharedLinks key={projectId} projectId={projectId} />;
  if (view === "homes") return <HouseholdLinks key={projectId} projectId={projectId} />;
  const status = view === "failed" ? "failed" : "by_hand";
  return <MessagesPanel key={`${projectId}-${status}`} projectId={projectId} status={status} />;
}

export interface GuestLinksScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  /** What the address asks to look at first. */
  readonly show?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-54, the links a wedding's guests answer from (Admin-Calls, D-373): those many share, each household's own, and the
 * messages that need somebody. The list of calls to make joins them with slice 3c.
 *
 *   <GuestLinksScreen weddingId={wedding} show={show} tabBar={<AppTabBar />} />
 */
export function GuestLinksScreen({ weddingId, show, tabBar }: GuestLinksScreenProps) {
  const [view, setView] = useState<LinksView>(() => linksViewOf(show));
  const { links } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <LinksHeader
          weddings={weddings}
          projectId={(links.canRead && projectId) || undefined}
          view={view}
          onView={setView}
          onWedding={choose}
        />
      }
      testID="guest-links"
    >
      <LinksBody projectId={projectId} view={view} />
    </Screen>
  );
}
