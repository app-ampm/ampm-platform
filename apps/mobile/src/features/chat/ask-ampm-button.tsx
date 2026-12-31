import { Button } from "@ampm/ui";

import { useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

import type { ConversationAbout } from "./new-conversation-screen";

interface AskAmpmButtonProps {
  readonly about: ConversationAbout;
  /** Over a picture: the message icon alone on an ivory circle, named for readers. */
  readonly compact?: boolean | undefined;
  /** `primary` where it is what an ivory card is for; `link` under a card's own buttons, saying what it opens. */
  readonly look?: "primary" | "secondary" | "link" | undefined;
  /** What the button says; "Ask AMPM", or "Chat about this" as a link. */
  readonly label?: string | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * "Ask AMPM" on a hotel, an enquiry or a wedding (CP-42, D-222, D-315): a conversation about that one, for a client only (demo prospects and staff have no chat with AMPM). A
 * secondary action; the page keeps its gold one.
 */
export function AskAmpmButton({
  about,
  compact = false,
  look = "secondary",
  label = look === "link" ? "Chat about this" : "Ask AMPM",
  fullWidth = false,
  className,
}: AskAmpmButtonProps) {
  const link = usePageLink();
  if (!useIsChatClient()) return null;
  const { enquiryId, hotelId, projectId } = about;
  const params = enquiryId
    ? { enquiryId }
    : {
        ...(hotelId ? { hotelId } : {}),
        ...(projectId ? { projectId } : {}),
      };
  const page = link({ pathname: "/portal/chat/new", params });
  if (compact) {
    return (
      <Button
        variant="ivory"
        size="sm"
        icon="message"
        accessibilityLabel="Ask AMPM"
        {...page}
        testID="ask-ampm"
      />
    );
  }
  return (
    <Button
      variant={look}
      size={look === "primary" ? "lg" : "md"}
      fullWidth={fullWidth}
      {...page}
      className={className}
      testID="ask-ampm"
    >
      {label}
    </Button>
  );
}
