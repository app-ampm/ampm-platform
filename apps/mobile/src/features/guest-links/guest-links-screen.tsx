import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { View } from "react-native";

import { useHomesToCall } from "@ampm/api-client";
import { EmptyState, FilterChip, Screen, Stack, useLayoutAt, useScrollToPart } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageColumns } from "@/components/page-columns";
import { CallsQueue } from "@/features/guest-calls/calls-queue";
import { callsTitle } from "@/features/guest-calls/guest-calls.format";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { GuestsGate, type GuestsUnread } from "@/features/guests/guests-gate";
import { PhoneNeeded } from "@/features/guests/phone-needed";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useRoomForAllColumns } from "@/features/hotels-admin/use-room-for-all-columns";

import { LINKS_VIEWS, linksViewOf, type LinksView } from "./guest-links.format";
import { HouseholdLinks } from "./household-links";
import { LinksSide, SharedNote } from "./links-side";
import { MessagesPanel } from "./messages-panel";
import { SharedLinks } from "./shared-links";

const NOT_THEIRS = {
  icon: "lock",
  title: "Not available for your role",
  description:
    "The RSVP team, the Project Manager and the Super Admin look after the calls and the links.",
} as const;

interface ViewProps {
  readonly view: LinksView;
  readonly onView: (view: LinksView) => void;
}

/** What to look at: the wedding's calls, its links or its messages. */
function ViewChips({ view, onView }: ViewProps) {
  const may = useGuestPermissions();
  const isPhone = !useLayoutAt("md");
  return (
    <ListTools isRolling={isPhone} testID="links-views">
      {LINKS_VIEWS.filter(({ needs }) => may[needs].canRead).map((option) => (
        <FilterChip
          key={option.view}
          label={option.label}
          selected={option.view === view}
          onPress={() => onView(option.view)}
          testID={`links-${option.view}`}
        />
      ))}
    </ListTools>
  );
}

type OneProps = ViewProps & { readonly projectId: string };

/** The links as a table, beside what they come to: under it until there is room for both. */
function Links({ projectId, view, onView }: OneProps) {
  const { links } = useGuestPermissions();
  const isShared = view === "shared";
  const isRoomy = useRoomForAllColumns();
  return (
    <Stack gap={6}>
      {links.canMake ? <PhoneNeeded projectId={projectId} /> : null}
      <PageColumns
        look="close"
        at="xl"
        ratio={isRoomy ? 2.6 : 2}
        main={
          isShared ? (
            <SharedLinks projectId={projectId} />
          ) : (
            <HouseholdLinks projectId={projectId} />
          )
        }
        side={
          isShared ? (
            <SharedNote />
          ) : (
            <LinksSide projectId={projectId} onCalls={() => onView("calls")} />
          )
        }
      />
    </Stack>
  );
}

function OneView(props: OneProps) {
  const { projectId, view } = props;
  if (view === "calls") return <CallsQueue key={projectId} projectId={projectId} />;
  if (view === "shared" || view === "homes") return <Links key={projectId} {...props} />;
  const status = view === "failed" ? "failed" : "by_hand";
  return <MessagesPanel key={`${projectId}-${status}`} projectId={projectId} status={status} />;
}

interface BodyProps extends ViewProps {
  /** Null while there is no wedding, undefined until the weddings are read. */
  readonly projectId: string | null | undefined;
}

function LinksBody({ projectId, view, onView }: BodyProps) {
  const top = useRef<ComponentRef<typeof View>>(null);
  const scrollTo = useScrollToPart();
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
  if (!projectId) return <TableLoading testID="links-loading" />;
  // Pressed at the foot of the page, where another view would open below its own start.
  const goTo = (next: LinksView): void => {
    onView(next);
    scrollTo(top);
  };
  return (
    <View ref={top} className="gap-6">
      <ViewChips view={view} onView={onView} />
      <OneView projectId={projectId} view={view} onView={goTo} />
    </View>
  );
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
 * TW-53 and TW-54, a wedding's calls and links (ACalls, ALinks, D-373, D-375): the homes somebody has to call, the
 * links many share, each household's own, and the messages that need somebody.
 *
 *   <GuestLinksScreen weddingId={wedding} show={show} tabBar={<AppTabBar />} />
 */
export function GuestLinksScreen({ weddingId, show, tabBar }: GuestLinksScreenProps) {
  const [view, setView] = useState<LinksView>(() => linksViewOf(show));
  const { calls } = useGuestPermissions();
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
        <GuestPartHeader
          title={isCalls ? callsTitle(first?.counts) : "Invitation links"}
          weddings={weddings}
          projectId={projectId}
          standing={undefined}
          onWedding={choose}
        />
      }
      testID="guest-links"
    >
      <GatedLinks {...{ projectId, unread, view }} onView={setView} />
    </Screen>
  );
}
