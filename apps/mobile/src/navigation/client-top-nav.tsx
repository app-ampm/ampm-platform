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
  navRailItemStyles,
  tabBarLockedText,
  uiCopy,
  type PageLink,
} from "@ampm/ui";

import { activeClientArea, CHAT_AREA, clientAreasFor, type ClientArea } from "./client-areas";
import { useClientChatUnread, useIsChatClient } from "./client-chat";
import { isOnRoute } from "./routes";
import { useAreaNavigation } from "./use-area-navigation";
import { useClientWaiting } from "./use-client-waiting";
import { useWindowClass } from "./use-window-class";

const current = (active: boolean) => (active ? { "aria-current": "page" as const } : {});

/** What a pill says to a screen reader: its name, a lock, or how many wait, as a tab says it. */
function spokenName(area: ClientArea, waiting: number): string {
  if (area.locked) return `${area.label}, ${uiCopy.tabBar.locked}`;
  return waiting > 0 ? `${area.label}, ${uiCopy.tabBar.badge(waiting)}` : area.label;
}

interface NavItemProps {
  readonly area: ClientArea;
  readonly active: boolean;
  readonly link: PageLink;
  /** What waits for them there: a proposal to answer, notices they have not seen. */
  readonly waiting: number;
  /** The icon beside the name, where the window has room for it. */
  readonly hasIcon: boolean;
}

/** One area: a pill, peacock while its screen shows; a locked one is muted and opens its page. */
function NavItem({ area, active, link, waiting, hasIcon }: NavItemProps) {
  const isMuted = area.locked === true && !active;
  const tone = active ? "onHighlight" : isMuted ? "inherit" : "primary";
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={spokenName(area, waiting)}
      accessibilityState={{ selected: active }}
      {...current(active)}
      className={cn(navRailItemStyles({ active }), "min-h-12 gap-2 px-3 lg:px-5")}
      testID={`client-top-nav-${area.key}`}
    >
      {hasIcon ? (
        <Icon name={area.icon} size="md" tone={tone} className={cn(isMuted && tabBarLockedText)} />
      ) : null}
      <Text weight="bold" tone={tone} className={cn(isMuted && tabBarLockedText)}>
        {area.label}
      </Text>
      <Badge count={waiting} size="md" tone={active ? "active" : "brand"} />
    </Pressable>
  );
}

interface AccountLinkProps {
  readonly name: string;
  readonly link: PageLink;
  /** The notices they have not seen, where no More pill counts them. */
  readonly unread: number;
}

/** The person's avatar, opening their account; the More pill, where there is one, is marked current there. */
function AccountLink({ name, link, unread }: AccountLinkProps) {
  const waiting = unread > 0 ? `, ${uiCopy.tabBar.badge(unread)}` : "";
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={`Account, ${name}${waiting}`}
      className={cn("rounded-full border border-transparent", focusRingStyles)}
      testID="client-top-nav-account"
    >
      {/* The link already says whose account it is. */}
      <Avatar
        name={name}
        size="lg"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {/* Over the avatar's shoulder, where a phone's tab has its count; the avatar is gold, so it is not. */}
      <Badge count={unread} size="md" tone="active" className="absolute -right-3 -top-2" />
    </Pressable>
  );
}

interface ChatLinkProps {
  readonly active: boolean;
  /** The conversations holding a reply they have not read. */
  readonly unread: number;
  /** "Chat with AMPM" beside the icon, where the window has room for the words. */
  readonly hasWords: boolean;
  readonly link: PageLink;
}

/** Live chat, beside the areas (C8, D-222): its own night pill. */
function ChatLink({ active, unread, hasWords, link }: ChatLinkProps) {
  const tone = active ? "onHighlight" : "primary";
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={spokenName(CHAT_AREA, unread)}
      accessibilityState={{ selected: active }}
      {...current(active)}
      className={cn(
        navRailItemStyles({ active }),
        // The bar is on night already. Named in both states, or NativeWind makes the link again.
        "on-night min-h-12 min-w-12 justify-center gap-2 px-3 xl:px-5",
        !active && "bg-surface-elevated",
      )}
      testID="client-top-nav-chat"
    >
      <Icon name={CHAT_AREA.icon} size="md" tone={tone} />
      {hasWords ? (
        <Text weight="bold" tone={tone}>
          {CHAT_AREA.label}
        </Text>
      ) : null}
      <Badge count={unread} size="md" tone={active ? "active" : "brand"} />
    </Pressable>
  );
}

interface AreaPillsProps extends ClientTopNavProps {
  readonly isOnChat: boolean;
  readonly waiting: ReturnType<typeof useClientWaiting>;
}

/** The person's areas on one night pill. */
function AreaPills({ me, pathname, isOnChat, waiting }: AreaPillsProps) {
  const { link } = useAreaNavigation();
  const { isDesktop, isRailExpanded } = useWindowClass();
  const place = { hasAvatar: isDesktop };
  // Three of a family's areas may each have a count, which a tablet on its side has room for without icons.
  const hasIcon = isDesktop && (isRailExpanded || !hasOwnWedding(me));
  const active = isOnChat ? undefined : activeClientArea(pathname, me, place)?.key;
  return (
    <Row
      gap={1}
      role="navigation"
      accessibilityLabel="Portal navigation"
      className="on-night rounded-full bg-surface-elevated p-1.25"
    >
      {clientAreasFor(me, place).map((area) => (
        <NavItem
          key={area.key}
          area={area}
          active={area.key === active}
          link={link(area.href)}
          waiting={waiting[area.key] ?? 0}
          hasIcon={hasIcon}
        />
      ))}
    </Row>
  );
}

export interface ClientTopNavProps {
  /** Not there yet while `/me` loads: the bar keeps the avatar's place until it answers. */
  readonly me: MeResponse | undefined;
  readonly pathname: string;
}

/**
 * The client portal's navigation on windows 768 and wider: the wordmark, the five areas on a night
 * pill (Wedding muted until AMPM is appointed, opening the page that explains it; Requests in place of More
 * at a desk once the wedding is theirs, D-320), Chat with the conversations AMPM answered, for a client
 * (D-222), and the person's avatar opening their account. It stays above the screens, clear of the status bar
 * and the notch.
 */
export function ClientTopNav({ me, pathname }: ClientTopNavProps) {
  const insets = useSafeAreaInsets();
  const { link } = useAreaNavigation();
  const { isDesktop, isRailExpanded } = useWindowClass();
  const isChatClient = useIsChatClient();
  const chatUnread = useClientChatUnread();
  const isOnChat = isOnRoute(pathname, CHAT_AREA.href);
  const waiting = useClientWaiting();
  return (
    <View
      role="banner"
      className="bg-surface"
      style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
      testID="client-top-nav"
    >
      <View className="w-full max-w-frame flex-row items-center gap-3 self-center px-8 py-5 lg:gap-6 lg:px-10">
        <Text variant="wordmark">AMPM</Text>
        <View className="flex-1 items-center">
          <AreaPills {...{ me, pathname, isOnChat, waiting }} />
        </View>
        {isChatClient ? (
          <ChatLink
            active={isOnChat}
            unread={chatUnread}
            hasWords={isRailExpanded}
            link={link(CHAT_AREA.href)}
          />
        ) : null}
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
