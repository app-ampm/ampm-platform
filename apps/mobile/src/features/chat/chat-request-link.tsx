import type { ConversationRequest } from "@ampm/core";
import { Button, type PageLink } from "@ampm/ui";

export interface ChatRequestLinkProps {
  readonly request: ConversationRequest;
  /** Where it stands, as this reader's side says it: "Being checked". */
  readonly standing: string;
  readonly link: PageLink;
  /** Whether the message it was made of is at the right, as the reader's own are. */
  readonly isAtEnd: boolean;
}

/**
 * Under the message a tracked request was made of (AC-37.2): its number, where it stands and the way to it.
 *
 *   <ChatRequestLink request={request} standing="Being checked" link={link(href)} isAtEnd={message.mine} />
 */
export function ChatRequestLink({ request, standing, link, isAtEnd }: ChatRequestLinkProps) {
  const { id, number, title } = request;
  return (
    <Button
      variant="link"
      size="sm"
      iconEnd="arrow-right"
      {...link}
      accessibilityLabel={`Request ${number}, “${title}”. ${standing}`}
      className={isAtEnd ? "self-end" : "self-start"}
      testID={`chat-request-${id}`}
    >
      {`Request ${number}, ${standing.toLowerCase()}`}
    </Button>
  );
}
