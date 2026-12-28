import { createHmac } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  DEFAULT_NOTIFICATION_TEMPLATES,
  errors,
  renderTemplate,
  type ProviderKeySet,
} from "@ampm/core";

import type { Env } from "../../env.js";
import { smsTransportFor } from "../admin/notification/sms-transports.js";
import { smtpTransport } from "../admin/notification/smtp-transport.js";
import { META_API_URL } from "../admin/notification/whatsapp-cloud.transport.js";
import { askExpo, EXPO_PROJECT, expoToken } from "./expo.js";

const TIMEOUT_MS = 15_000;

/** Whom the one real message of a try goes to: the Super Admin who pasted the keys. */
export interface TryFor {
  readonly email: string | null;
  readonly mobile: string | null;
}

const refuse = (path: string, message: string) =>
  errors.validation([{ path: `values.${path}`, message }], message);
const noAnswer = (who: string) =>
  errors.unavailable(`${who} doesn’t answer just now, so nothing was saved. Try again in a minute`);

/** The provider's answer to a read that needs the key: its status, or null when there was none. */
async function statusOf(url: string, authorization: string): Promise<number | null> {
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const response = await fetch(url, { headers: { authorization }, signal });
    await response.body?.cancel();
    return response.status;
  } catch {
    return null;
  }
}

/** Sends the one email a try of the email keys is, to the person who pasted them. */
async function tryEmail(env: Env, to: TryFor): Promise<void> {
  if (!to.email) throw refuse("apiKey", "Your own login has no email to try them with");
  const text =
    "The email keys you just pasted on AMPM's Developer page work. This is the email that tried them.";
  try {
    await smtpTransport(env).sendMail({
      from: env.EMAIL_FROM,
      to: to.email,
      subject: "AMPM: the email keys work",
      text,
      html: `<p>${text}</p>`,
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    if (code === "EAUTH") throw refuse("apiKey", "Resend doesn’t know this key");
    if (code === "EENVELOPE" || code === "EMESSAGE") {
      throw refuse(
        "from",
        "Resend won’t send from this address. Its domain must be verified there",
      );
    }
    throw noAnswer("Resend");
  }
}

async function tryPayments(env: Env): Promise<void> {
  const basic = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const status = await statusOf("https://api.razorpay.com/v1/payments?count=1", `Basic ${basic}`);
  if (status === 401)
    throw refuse("keySecret", "Razorpay doesn’t know this key and secret together");
  if (status === null || status >= 300) throw noAnswer("Razorpay");
}

/** A provider answers for its key, its sender and its template only by a real message. */
async function trySms(env: Env, { mobile }: TryFor): Promise<void> {
  const transport = smsTransportFor(env);
  if (!transport || !mobile) throw errors.validation([{ path: "testMobile", message: "Needed" }]);
  const templateKey = "auth.client_otp";
  const variables = { code: "123456" };
  const template = DEFAULT_NOTIFICATION_TEMPLATES[templateKey];
  const content = template ? renderTemplate(template, "sms", variables).content : null;
  if (content?.kind !== "sms") throw errors.internal("the sign-in message has no SMS text");
  try {
    await transport.sendSms({ to: mobile, text: content.text, templateKey, variables });
  } catch (error) {
    const code = error instanceof Error ? error.message : "unknown";
    const message = `The test message was refused (${code}). Check the key, the sender and the template`;
    throw refuse("apiKey", message);
  }
}

async function tryWhatsapp(env: Env): Promise<void> {
  const url = `${META_API_URL}/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=id`;
  const status = await statusOf(url, `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`);
  if (status === null || status >= 500 || status === 429) throw noAnswer("Meta");
  if (status === 401) throw refuse("accessToken", "Meta doesn’t know this token, or it has ended");
  if (status >= 300) {
    throw refuse("phoneNumberId", "This token may not use this number. Check both on Meta’s page");
  }
  if (env.WHATSAPP_APP_SECRET) await tryAppSecret(url, env);
}

/**
 * The same question again, with the proof that Meta takes only from who has the secret of the token's own app
 * (`appsecret_proof`). With a wrong secret every report of Meta would be turned away here, and nobody would hear of it.
 */
async function tryAppSecret(url: string, env: Env): Promise<void> {
  const { WHATSAPP_ACCESS_TOKEN: token = "", WHATSAPP_APP_SECRET: secret = "" } = env;
  const proof = createHmac("sha256", secret).update(token).digest("hex");
  const status = await statusOf(`${url}&appsecret_proof=${proof}`, `Bearer ${token}`);
  if (status === null || status >= 500 || status === 429) throw noAnswer("Meta");
  if (status >= 300) {
    throw refuse("appSecret", "This is not the secret of the app that the token is from");
  }
}

async function tryExpo(env: Env): Promise<void> {
  const answer = await askExpo(expoToken(env), PROJECT_QUERY, { name: EXPO_PROJECT });
  if (answer.state === "no_answer") throw noAnswer("Expo");
  if (answer.state !== "known") {
    throw refuse("accessToken", "Expo doesn’t know this token, or it can’t see AMPM’s app");
  }
}

const PROJECT_QUERY = "query($name: String!) { app { byFullName(fullName: $name) { id } } }";

/**
 * Tries a set of keys with its provider before it is saved (D-436): one email or SMS to the person who pasted them, or a
 * read that needs the key. It throws what is wrong in plain words, on the part it is about, and never a provider's own
 * words. What a provider can't be asked about, a webhook's secret, is taken as it is.
 *
 * @example
 * await keyTry.run("payments", store.settingsWith("payments", values), { email, mobile: null });
 */
@Injectable()
export class ProviderKeyTry {
  run(set: ProviderKeySet, env: Env, to: TryFor): Promise<void> {
    switch (set) {
      case "email":
        return tryEmail(env, to);
      case "payments":
        return tryPayments(env);
      case "sms":
        return trySms(env, to);
      case "whatsapp":
        return tryWhatsapp(env);
      case "expo":
        return tryExpo(env);
    }
  }
}
