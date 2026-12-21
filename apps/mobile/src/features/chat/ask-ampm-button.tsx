import { useRouter } from "expo-router";

import { Button } from "@ampm/ui";

import { useIsChatClient } from "@/navigation/client-chat";

import type { ConversationAbout } from "./new-conversation-screen";

interface AskAmpmButtonProps {
  readonly about: ConversationAbout;
  /** Over a picture: the message icon alone on a pearl circle, named for readers. */
  readonly compact?: boolean | undefined;
  /** `link` under a card's own buttons, so it does not compete with them; it says what it opens. */
  readonly look?: "secondary" | "link" | undefined;
  /** What the button says; "Ask AMPM", or "Chat about this" as a link. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
}

/**
 * "Ask AMPM" on a hotel or an enquiry (CP-42, D-222): a conversation about that one, for a client
 * only (demo prospects and staff have no chat with AMPM). A secondary action; the page keeps its gold one.
 */
export function AskAmpmButton({
  about,
  compact = false,
  look = "secondary",
  label = look === "link" ? "Chat about this" : "Ask AMPM",
  className,
}: AskAmpmButtonProps) {
  const router = useRouter();
  if (!useIsChatClient()) return null;
  const params = about.enquiryId
    ? { enquiryId: about.enquiryId }
    : about.hotelId
      ? { hotelId: about.hotelId }
      : {};
  const open = (): void => router.push({ pathname: "/portal/chat/new", params });
  if (compact) {
    return (
      <Button
        variant="paper"
        size="sm"
        icon="message"
        accessibilityLabel="Ask AMPM"
        onPress={open}
        testID="ask-ampm"
      />
    );
  }
  return (
    <Button variant={look} icon="message" onPress={open} className={className} testID="ask-ampm">
      {label}
    </Button>
  );
}
