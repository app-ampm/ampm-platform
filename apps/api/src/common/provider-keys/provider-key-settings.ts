import { randomBytes } from "node:crypto";

import { providerKeyFields, SECRET_KEY_FIELDS, type ProviderKeySet } from "@ampm/core";

import type { Env } from "../../env.js";

/*
 * What each part of the Developer page's keys (D-436) is among the API's settings, both ways: the settings a saved set
 * gives, and the values the server itself was started with.
 */

/** One set's values by the names of `PROVIDER_KEY_VALUES` in @ampm/core; null for a part that is not set. */
export type KeyValues = Readonly<Record<string, string | null>>;

type Settings = Readonly<Record<string, string | undefined>>;

/** Which setting each part is. */
const SETTING_OF: Readonly<Record<ProviderKeySet, Readonly<Record<string, keyof Env>>>> = {
  email: {
    apiKey: "SMTP_PASSWORD",
    from: "EMAIL_FROM",
    webhookSecret: "RESEND_WEBHOOK_SECRET",
  },
  payments: {
    keyId: "RAZORPAY_KEY_ID",
    keySecret: "RAZORPAY_KEY_SECRET",
    webhookSecret: "RAZORPAY_WEBHOOK_SECRET",
  },
  sms: {
    provider: "SMS_PROVIDER",
    apiKey: "SMS_API_KEY",
    senderId: "SMS_SENDER_ID",
    signInTemplate: "SMS_OTP_TEMPLATE",
    hotelFormTemplate: "SMS_HOTEL_FORM_TEMPLATE",
    entityId: "SMS_DLT_ENTITY_ID",
    showsCodes: "CLIENT_OTP_SCREEN_ECHO",
  },
  whatsapp: {
    accessToken: "WHATSAPP_ACCESS_TOKEN",
    phoneNumberId: "WHATSAPP_PHONE_NUMBER_ID",
    appSecret: "WHATSAPP_APP_SECRET",
    verifyToken: "WHATSAPP_VERIFY_TOKEN",
  },
  expo: { accessToken: "EXPO_ACCESS_TOKEN", sendsPush: "PUSH_PROVIDER" },
};

/** What else holds once a set was pasted: the provider it is for is the one in use. */
const COMES_WITH: Readonly<Record<ProviderKeySet, Settings>> = {
  email: {
    EMAIL_PROVIDER: "smtp",
    SMTP_HOST: "smtp.resend.com",
    SMTP_PORT: "587",
    SMTP_SECURE: "false",
    SMTP_USER: "resend",
  },
  payments: { PAYMENT_PROVIDER: "razorpay" },
  sms: {},
  whatsapp: {},
  expo: {},
};

/** Whether the server's own settings hold this set. */
const IS_ON_SERVER: Readonly<Record<ProviderKeySet, (env: Env) => boolean>> = {
  email: (env) => env.EMAIL_PROVIDER === "smtp" && Boolean(env.SMTP_PASSWORD),
  payments: (env) => env.PAYMENT_PROVIDER === "razorpay",
  sms: (env) => env.SMS_PROVIDER !== "console",
  whatsapp: (env) => Boolean(env.WHATSAPP_ACCESS_TOKEN),
  expo: (env) => Boolean(env.EXPO_ACCESS_TOKEN),
};

/**
 * The settings a saved set stands for; a part that is null takes its setting away.
 *
 * @example
 * settingsOf("expo", { accessToken: "…", sendsPush: "false" }); // { EXPO_ACCESS_TOKEN: "…", PUSH_PROVIDER: "console" }
 */
export function settingsOf(set: ProviderKeySet, values: KeyValues): Settings {
  const own = Object.entries(SETTING_OF[set]).map(([part, setting]) => {
    const value = values[part] ?? undefined;
    if (setting !== "PUSH_PROVIDER") return [setting, value];
    return [setting, value === "true" ? "expo" : "console"];
  });
  return { ...COMES_WITH[set], ...Object.fromEntries(own) };
}

/**
 * What stands in for a saved set that can't be opened any more, or that the server can't run with. Payments and sign-in codes stay shut until they are pasted
 * again: the server's own settings may be from before both went over to a real provider. The secrets are made up, so no provider takes them and no signature fits them. For the other sets it is null, and the server's own hold.
 */
export function shutValues(set: ProviderKeySet, shown: KeyValues): KeyValues | null {
  if (set !== "payments" && set !== "sms") return null;
  const own = providerKeyFields(set).map((part) => {
    const isSecret = SECRET_KEY_FIELDS[set].includes(part);
    return [part, isSecret ? randomBytes(32).toString("hex") : (shown[part] ?? null)];
  });
  return Object.fromEntries(own);
}

/** What the server holds of a set by itself, or null when it has none of it. */
export function serverValues(set: ProviderKeySet, env: Env): KeyValues | null {
  if (!IS_ON_SERVER[set](env)) return null;
  const own = Object.entries(SETTING_OF[set]).map(([part, setting]) => {
    const value = env[setting];
    if (setting === "PUSH_PROVIDER") return [part, String(value === "expo")];
    return [part, value === undefined ? null : String(value)];
  });
  return Object.fromEntries(own);
}
