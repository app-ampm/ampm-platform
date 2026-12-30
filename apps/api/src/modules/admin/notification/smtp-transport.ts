import nodemailer from "nodemailer";

import type { Env } from "../../../env.js";
import type { MailTransport } from "./smtp-email.adapter.js";

/**
 * How long to wait for the mail server in milliseconds: to find it, to reach it, for its first word, and for each answer
 * after that (D-453). nodemailer's own limits run from half a minute to ten. A message that hits one is tried again.
 */
export const MAIL_LIMITS = {
  dnsTimeout: 10_000,
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
} as const;

/**
 * The mail server as the settings have it; the one file that imports nodemailer.
 *
 * @example
 * const email = new SmtpEmailAdapter(smtpTransport(env), env.EMAIL_FROM, logger);
 */
export function smtpTransport(
  env: Env,
  limits: Partial<Record<keyof typeof MAIL_LIMITS, number>> = {},
): MailTransport {
  const transporter = nodemailer.createTransport({
    ...MAIL_LIMITS,
    ...limits,
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    // Require TLS when not using implicit TLS, so a stripped STARTTLS aborts rather than sending the
    // credentials and message in cleartext (security.md). Auth is set only when both parts are present
    // (env refuses a user without a password), never with an empty password.
    requireTLS: !env.SMTP_SECURE,
    ...(env.SMTP_USER && env.SMTP_PASSWORD
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }
      : {}),
  });
  return {
    async sendMail(message) {
      const info = await transporter.sendMail(message);
      return { messageId: info.messageId };
    },
  };
}
