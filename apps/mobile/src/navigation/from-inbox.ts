/** In the address of a page opened from the Inbox's Everything: `/enquiries/abc?stage=waiting&from=inbox`. */
export const FROM_INBOX = "inbox";

/** What its arrow is called there, for a screen reader. */
export const BACK_TO_INBOX = "Back to the inbox";

/**
 * Whether a page was opened from the Inbox's Everything, so that its arrow goes back there and not to the list
 * the page belongs to.
 *
 *   const { from } = useLocalSearchParams<{ from?: string }>();
 *   <ChatConversationScreen isFromInbox={isFromInbox(from)} … />
 */
export function isFromInbox(from: string | readonly string[] | undefined): boolean {
  return from === FROM_INBOX;
}
