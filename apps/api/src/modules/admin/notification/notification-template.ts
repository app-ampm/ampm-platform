import {
  CODE_TEMPLATE,
  CONFIG_REGISTRY,
  noticeEmailPath,
  type NotificationTemplate,
  type NotificationTemplates,
} from "@ampm/core";

function codeTemplate(
  stored: NotificationTemplate,
  fallback: NotificationTemplate | undefined,
): NotificationTemplate {
  const whatsapp = stored.whatsapp ?? fallback?.whatsapp;
  const copyCode = fallback?.whatsapp?.copyCode;
  return {
    ...fallback,
    ...stored,
    ...(whatsapp ? { whatsapp: { ...whatsapp, ...(copyCode ? { copyCode } : {}) } } : {}),
  };
}

/**
 * A template by key from the stored configuration. A template added in code after a database was seeded
 * is not in its stored copy yet (the seed never overwrites a value the Super Admin may have edited), so
 * fall back to the code default for that key. Its push wording alone falls back too (D-245): a push is
 * sent only to a person who turned it on, so a copy saved before push existed must not silence it. The
 * email beside a notice falls back the same way (D-250, D-253): a copy saved while it had only a push has none. A one-time
 * code falls back for every way it travels (D-442): a copy from when it went by SMS alone must not keep it off the others,
 * and the button Meta wants on its WhatsApp message isn't something the Super Admin edits.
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
  if (templateKey === CODE_TEMPLATE) return codeTemplate(template, fallback);
  const hasEmailBeside = noticeEmailPath(templateKey, "") !== null;
  return {
    ...(fallback?.push ? { push: fallback.push } : {}),
    ...(fallback?.email && hasEmailBeside ? { email: fallback.email } : {}),
    ...template,
  };
}
