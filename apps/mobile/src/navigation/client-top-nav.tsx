import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { hasOwnWedding } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import {
  Avatar,
  Badge,
  Icon,
  pagePress,
  Row,
  Text,
  cn,
  focusRingStyles,
  tabBarLockedText,
  uiCopy,
  Wordmark,
  type PageLink,
} from "@ampm/ui";

import { activeClientArea, CHAT_AREA, clientAreasFor, type ClientArea } from "./client-areas";
import { useClientChatUnread, useIsChatClient } from "./client-chat";
import { isOnRoute } from "./routes";
import { useAreaNavigation } from "./use-area-navigation";
import { useClientWaiting } from "./use-client-waiting";
import { useWindowClass } from "./use-window-class";

const current = (active: boolean) => (active ? { "aria-current": "page" as const } : {});

/** What a word says to a screen reader: its name, a lock, or how many wait, as a tab says it. */
function spokenName(area: ClientArea, waiting: number): string {
  if (area.locked) return `${area.label}, ${uiCopy.tabBar.locked}`;
  return waiting > 0 ? `${area.label}, ${uiCopy.tabBar.badge(waiting)}` : area.label;
}

/** Words on the page's own ground, with a gold line under the open one; 34 apart where the window has the room. */
const ITEM = cn(
  "min-h-13 flex-row items-center gap-2 border-b-2 border-transparent active:opacity-80",
  focusRingStyles,
);
const OPEN_ITEM = "border-brand";

interface NavItemProps {
  readonly area: ClientArea;
  readonly active: boolean;
  readonly link: PageLink;
  /** What waits for them there: a proposal to answer, notices they have not seen. */
  readonly waiting: number;
  /** An icon in place of the words, where the window has no room for them. */
  readonly isIcon?: boolean | undefined;
  readonly testID: string;
}

/** One area: its name, with a gold line under it while its screen shows; a locked one is muted and opens its page. */
function NavItem({ area, active, link, waiting, isIcon, testID }: NavItemProps) {
  const isMuted = area.locked === true && !active;
  const tone = active ? "primary" : isMuted ? "inherit" : "body";
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={spokenName(area, waiting)}
      accessibilityState={{ selected: active }}
      {...current(active)}
      className={cn(ITEM, active && OPEN_ITEM, isIcon && "min-w-touch justify-center")}
      testID={testID}
    >
      {isIcon ? (
        <Icon name={area.icon} tone={active ? "primary" : "muted"} />
      ) : (
        <Text
          weight={active ? "semibold" : "medium"}
          tone={tone}
          className={cn("text-sm web:hover:text-primary", isMuted && tabBarLockedText)}
        >
          {area.label}
        </Text>
      )}
      {/* On the word's own line: the item is taller than its words. */}
      <Badge count={waiting} size="sm" className="self-center" />
    </Pressable>
  );
}

interface AccountLinkProps {
  readonly name: string;
  readonly link: PageLink;
  /** The notices they have not seen, where no More counts them. */
  readonly unread: number;
}

/** The person's name and avatar, opening their account; More, where there is one, is marked current there. */
function AccountLink({ name, link, unread }: AccountLinkProps) {
  const { isRailExpanded } = useWindowClass();
  const waiting = unread > 0 ? `, ${uiCopy.tabBar.badge(unread)}` : "";
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={`Account, ${name}${waiting}`}
      className={cn("min-h-touch flex-row items-center gap-3 rounded", focusRingStyles)}
      testID="client-top-nav-account"
    >
      {/* The link already says whose account it is. */}
      {isRailExpanded ? (
        <Text aria-hidden tone="primary" className="text-sm" numberOfLines={1}>
          {name}
        </Text>
      ) : null}
      <Avatar
        name={name}
        size="sm"
        className="h-9.5 w-9.5"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {/* Over the avatar's shoulder, where a phone's tab has its count; the avatar is gold, so it is not. */}
      <Badge count={unread} size="md" tone="active" className="absolute -right-3 -top-2" />
    </Pressable>
  );
}

interface AreaWordsProps extends ClientTopNavProps {
  readonly waiting: ReturnType<typeof useClientWaiting>;
}

/** The person's areas, then live chat for a client who has it (C8, D-222): an icon where the words would not fit. */
function AreaWords({ me, pathname, waiting }: AreaWordsProps) {
  const { link } = useAreaNavigation();
  const { isDesktop } = useWindowClass();
  const isChatClient = useIsChatClient();
  const chatUnread = useClientChatUnread();
  const isOnChat = isOnRoute(pathname, CHAT_AREA.href);
  const place = { hasAvatar: isDesktop };
  const active = isOnChat ? undefined : activeClientArea(pathname, me, place)?.key;
  return (
    <Row gap={5} role="navigation" accessibilityLabel="Portal navigation" className="xl:gap-8">
      {clientAreasFor(me, place).map((area) => (
        <NavItem
          key={area.key}
          area={area}
          active={area.key === active}
          link={link(area.href)}
          waiting={waiting[area.key] ?? 0}
          testID={`client-top-nav-${area.key}`}
        />
      ))}
      {isChatClient ? (
        <NavItem
          area={CHAT_AREA}
          active={isOnChat}
          link={link(CHAT_AREA.href)}
          waiting={chatUnread}
          isIcon={!isDesktop}
          testID="client-top-nav-chat"
        />
      ) : null}
    </Row>
  );
}

export interface ClientTopNavProps {
  /** Not there yet while `/me` loads: the bar keeps the avatar's place until it answers. */
  readonly me: MeResponse | undefined;
  readonly pathname: string;
}

/**
 * The client portal's navigation on windows 768 and wider (AHomeSub, APortal): the wordmark, the five areas as words
 * (Wedding muted until AMPM is appointed, opening the page that explains it; Requests in place of More at a desk once the
 * wedding is theirs, D-320), Chat with the conversations AMPM answered, for a client (D-222), and the person's name and
 * avatar opening their account. It stays above the screens, clear of the status bar and the notch.
 */
export function ClientTopNav({ me, pathname }: ClientTopNavProps) {
  const insets = useSafeAreaInsets();
  const { link } = useAreaNavigation();
  const { isDesktop } = useWindowClass();
  const waiting = useClientWaiting();
  return (
    <View
      role="banner"
      className="bg-surface"
      style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
      testID="client-top-nav"
    >
      <View className="w-full max-w-frame flex-row items-center gap-3 self-center px-8 py-5 lg:gap-10 lg:px-10">
        <Wordmark />
        {/* Against the right edge where nobody's name stands there. */}
        <View className="flex-1 items-end lg:items-center">
          <AreaWords {...{ me, pathname, waiting }} />
        </View>
        {/* Below 1024 the five areas fill the bar, and More already opens the account. */}
        {isDesktop && me ? (
          <AccountLink
            name={me.principal.name}
            link={link("/account")}
            // The areas of a family's own wedding have no More to count them on.
            unread={hasOwnWedding(me) ? (waiting.more ?? 0) : 0}
          />
        ) : null}
        {isDesktop && !me ? <View className="h-12 w-12" /> : null}
      </View>
    </View>
  );
}
