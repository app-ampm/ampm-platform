import { noticeEmailPath } from "@ampm/core";

import type { QueueNotification } from "./notification-queue.js";
import type { NotificationRepository } from "./notification.repository.js";

/**
 * The email that goes beside an in-app notice, a client's (D-250) or the team's (D-253), or null when the
 * notice has none (one whose sender emails for itself) or the person has no email address. It greets them by
 * name and links to the notice's subject in the app; their preference for the topic still decides
 * (`recipientChannel`).
 */
async function noticeEmail(
  input: QueueNotification,
  repository: NotificationRepository,
  webAppUrl: string,
): Promise<QueueNotification | null> {
  if (input.channel !== "in_app" || input.recipientType !== "user") return null;
  const path = noticeEmailPath(input.templateKey, input.entityId ?? null, input.entityType ?? null);
  if (path === null) return null;
  const [email, name] = await Promise.all([
    repository.recipientEmail(input.recipientId),
    repository.recipientName(input.recipientId),
  ]);
  if (!email || !name) return null;
  return { ...input, channel: "email", variables: { name, link: `${webAppUrl}${path}` } };
}

/**
 * What goes on `channel` beside an in-app notice: the same notice to the person's phones (D-245), whose
 * wording the send path checks, or the email above; null when there is nothing to send.
 *
 * @example
 * const beside = await noticeBeside(input, "email", repository, env.WEB_APP_URL);
 */
export async function noticeBeside(
  input: QueueNotification,
  channel: "push" | "email",
  repository: NotificationRepository,
  webAppUrl: string,
): Promise<QueueNotification | null> {
  if (channel === "push") return { ...input, channel };
  return noticeEmail(input, repository, webAppUrl);
}
