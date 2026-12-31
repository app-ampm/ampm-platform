import type { MeResponse } from "@ampm/core";
import { Badge, Card, Icon, ListItem } from "@ampm/ui";

import { useClientChatUnread, useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

import { hasHotelAssistance } from "./portal.format";

/** The way into the client's hotel enquiries (Flow 2), for a client whose plan includes them. */
export function EnquiriesLink() {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title="Your enquiries"
      subtitle="What we asked, and what the hotels said"
      leading={<Icon name="clipboard" />}
      showChevron
      {...link("/portal/requests")}
      className="border-t-0"
      testID="enquiries-link"
    />
  );
}

/** The same on a card of its own, for a client who holds enquiries without the plan (an agreement, a project). */
export function OwnEnquiries({ me }: { readonly me: MeResponse }) {
  if (!hasHotelAssistance(me)) return null;
  return (
    <Card padding="none" className="px-5 py-1 md:px-8">
      <EnquiriesLink />
    </Card>
  );
}

/**
 * The way into the chat at the foot of a phone's home, with how many conversations hold a reply the
 * client has not read (CP-42); the portal's top navigation carries it from 768.
 */
export function ChatCard() {
  const link = usePageLink();
  const canChat = useIsChatClient();
  const waiting = useClientChatUnread();
  if (!canChat) return null;
  return (
    <Card padding="none" className="px-5 py-1 md:px-8" testID="home-links">
      <ListItem
        tone="plain"
        title="Chat with AMPM"
        subtitle={waiting > 0 ? "We replied" : "Ask a quick question"}
        leading={<Icon name="message" />}
        trailing={<Badge count={waiting} />}
        showChevron
        {...link("/portal/chat")}
        className="border-t-0"
        testID="chat-link"
      />
    </Card>
  );
}
