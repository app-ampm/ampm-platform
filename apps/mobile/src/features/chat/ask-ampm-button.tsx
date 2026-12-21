import { useRouter } from "expo-router";

import { Button } from "@ampm/ui";

import { useIsChatClient } from "@/navigation/client-chat";

import type { ConversationAbout } from "./new-conversation-screen";

interface AskAmpmButtonProps {
  readonly about: ConversationAbout;
  /** On a sticky bar beside the gold action, the button is the message icon alone, named for readers. */
  readonly compact?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * "Ask AMPM" on a hotel or an enquiry (CP-42, D-222): a conversation about that one, for a client
 * only (demo prospects and staff have no chat with AMPM). A secondary action; the page keeps its gold one.
 */
export function AskAmpmButton({ about, compact = false, className }: AskAmpmButtonProps) {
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
        variant="night"
        icon="message"
        accessibilityLabel="Ask AMPM"
        onPress={open}
        testID="ask-ampm"
      />
    );
  }
  return (
    <Button
      variant="secondary"
      icon="message"
      onPress={open}
      className={className}
      testID="ask-ampm"
    >
      Ask AMPM
    </Button>
  );
}
