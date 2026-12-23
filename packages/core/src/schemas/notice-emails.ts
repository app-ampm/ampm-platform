import { clientNoticePath } from "./client-notice-emails";
import { staffNoticePath } from "./staff-notices";

/**
 * The app path the email beside an in-app notice links to, a client's (D-250) or the team's (D-253), or
 * null for a notice that has no email beside it. No key is in both lists.
 *
 * @example
 * noticeEmailPath("enquiry.submitted", enquiryId); // "/enquiries/<id>"
 */
export function noticeEmailPath(
  templateKey: string,
  entityId: string | null,
  entityType: string | null = null,
): string | null {
  return (
    clientNoticePath(templateKey, entityId, entityType) ?? staffNoticePath(templateKey, entityId)
  );
}
