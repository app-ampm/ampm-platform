import { useState, type ReactNode } from "react";

import { useHomesToCall } from "@ampm/api-client";
import type { HomesToCallPage } from "@ampm/core";
import { EmptyState, FilterChip, Screen, ScreenHeader, ScrollRow, Skeleton, Stack } from "@ampm/ui";

import { CallsQueue } from "@/features/guest-calls/calls-queue";
import { callsTitle } from "@/features/guest-calls/guest-calls.format";
import { GuestWeddingPick } from "@/features/guests/guest-wedding-pick";
import { GuestsGate, type GuestsUnread } from "@/features/guests/guests-gate";
import { PhoneNeeded } from "@/features/guests/phone-needed";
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
  description:
    "The RSVP team, the Project Manager and the Super Admin look after the calls and the links.",
} as const;

interface HeaderProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string | undefined;
  readonly view: LinksView;
  /** How many homes wait for a call, on the page of those. */
  readonly counts: HomesToCallPage["counts"] | undefined;
  readonly onView: (view: LinksView) => void;
  readonly onWedding: (projectId: string | null) => void;
}

/** Whose wedding, and what to look at: its calls, its links or its messages. */
function LinksHeader({ weddings, projectId, view, counts, onView, onWedding }: HeaderProps) {
  const { isWide } = useWindowClass();
  const may = useGuestPermissions();
  const views = LINKS_VIEWS.filter(({ needs }) => may[needs].canRead);
  const only = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader title={callsTitle(counts)} subtitle={only} />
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
  const { links } = useGuestPermissions();
  if (projectId === null) {
    return (
      <EmptyState
        icon="heart"
        title="No wedding yet"
        description="Whom to call and the links show here once you are on a wedding’s team."
        testID="links-no-wedding"
      />
    );
  }
  if (!projectId) return <Skeleton className="h-96 w-full rounded-3xl" testID="links-loading" />;
  if (view === "calls") return <CallsQueue key={projectId} projectId={projectId} />;
  if (view === "shared" || view === "homes") {
    const Links = view === "shared" ? SharedLinks : HouseholdLinks;
    return (
      <Stack gap={4.5} key={projectId}>
        {links.canMake ? <PhoneNeeded projectId={projectId} /> : null}
        <Links projectId={projectId} />
      </Stack>
    );
  }
  const status = view === "failed" ? "failed" : "by_hand";
  return <MessagesPanel key={`${projectId}-${status}`} projectId={projectId} status={status} />;
}

interface GatedProps extends BodyProps {
  /** Why their weddings could not be read. */
  readonly unread: GuestsUnread | null;
}

function GatedLinks({ unread, ...body }: GatedProps) {
  const { links } = useGuestPermissions();
  return (
    <GuestsGate
      canOpen={links.canRead}
      notTheirs={NOT_THEIRS}
      unread={unread}
      signIn="Sign in to view the calls and links"
      testID="links-not-theirs"
    >
      <LinksBody {...body} />
    </GuestsGate>
  );
}

export interface GuestLinksScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  /** What the address asks to look at first. */
  readonly show?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-53 and TW-54, a wedding's calls and links (Admin-Calls, D-373, D-375): the homes somebody has to call, the links
 * many share, each household's own, and the messages that need somebody.
 *
 *   <GuestLinksScreen weddingId={wedding} show={show} tabBar={<AppTabBar />} />
 */
export function GuestLinksScreen({ weddingId, show, tabBar }: GuestLinksScreenProps) {
  const [view, setView] = useState<LinksView>(() => linksViewOf(show));
  const { links, calls } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const isCalls = view === "calls";
  // The same list the page shows, for how many are on it.
  const { first } = useHomesToCall(projectId ?? "", "now", {
    enabled: Boolean(projectId) && calls.canRead && isCalls,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <LinksHeader
          weddings={weddings}
          projectId={(links.canRead && projectId) || undefined}
          view={view}
          counts={isCalls ? first?.counts : undefined}
          onView={setView}
          onWedding={choose}
        />
      }
      testID="guest-links"
    >
      <GatedLinks {...{ projectId, unread, view }} />
    </Screen>
  );
}
