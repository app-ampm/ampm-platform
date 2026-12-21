import {
  CONFIG_REGISTRY,
  noticeEmailPath,
  type NotificationTemplate,
  type NotificationTemplates,
} from "@ampm/core";

/**
 * A template by key from the stored configuration. A template added in code after a database was seeded
 * is not in its stored copy yet (the seed never overwrites a value the Super Admin may have edited), so
 * fall back to the code default for that key. Its push wording alone falls back too (D-245): a push is
 * sent only to a person who turned it on, so a copy saved before push existed must not silence it. The
 * email beside a notice falls back the same way (D-250, D-253): a copy saved while it had only a push has none.
 *
 * @example
 * const template = templateOf(await this.config.get("notification.templates"), "chat.message");
 */
export function templateOf(
  stored: NotificationTemplates,
  templateKey: string,
): NotificationTemplate | undefined {
  const fallback = CONFIG_REGISTRY["notification.templates"].default[templateKey];
  const template = stored[templateKey];
  if (!template) return fallback;
  const hasEmailBeside = noticeEmailPath(templateKey, "") !== null;
  return {
    ...(fallback?.push ? { push: fallback.push } : {}),
    ...(fallback?.email && hasEmailBeside ? { email: fallback.email } : {}),
    ...template,
  };
}
