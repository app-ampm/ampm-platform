import nodemailer from "nodemailer";

import type { Env } from "../../../env.js";
import type { MailTransport } from "./smtp-email.adapter.js";

/**
 * The mail server as the settings have it; the one file that imports nodemailer.
 *
 * @example
 * const email = new SmtpEmailAdapter(smtpTransport(env), env.EMAIL_FROM, logger);
 */
export function smtpTransport(env: Env): MailTransport {
  const transporter = nodemailer.createTransport({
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
