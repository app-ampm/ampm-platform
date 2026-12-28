import { z } from "zod";

import { authenticatorCode as code } from "./authenticator-code";
import { isoDateTime, storableText } from "./common";

/*
 * The keys of the services AMPM works with, pasted by a Super Admin on the Developer page (D-436): email, payments, SMS,
 * WhatsApp and Expo. They go one way. The server keeps them sealed and never sends one back: an answer says only that a
 * key is there and how it ends.
 */

export const providerKeySet = z.enum(["email", "payments", "sms", "whatsapp", "expo"]);
export type ProviderKeySet = z.infer<typeof providerKeySet>;

/** A value copied from a provider's page: one word, whatever stood around it when it was copied. */
const pasted = (max = 600) =>
  storableText()
    .min(1, "Paste the key")
    .max(max, "This is too long to be a key")
    .regex(/^\S+$/, "A key has no spaces in it");

/** One that always starts the same way, so that a key pasted into the wrong box is noticed. */
const startingWith = (start: string) => pasted().startsWith(start, `This key starts with ${start}`);

const yesOrNo = z.enum(["true", "false"]);

/** `AMPM <hello@example.com>`, or the address alone. */
const sender = storableText()
  .max(200)
  .regex(
    /^(?:[^<>"\r\n]{1,100} <[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/,
    "Write it as AMPM <hello@example.com>",
  );

/** What each set holds. All of it is text, as the settings of a server are. */
export const PROVIDER_KEY_VALUES = {
  email: z.object({
    apiKey: startingWith("re_"),
    from: sender,
    webhookSecret: startingWith("whsec_").nullable(),
  }),
  payments: z.object({
    keyId: pasted().regex(/^rzp_(?:live|test)_\w+$/, "This key starts with rzp_live_"),
    keySecret: pasted(),
    /** Chosen by whoever enters the address at Razorpay, and all that says a payment is real: never a short word. */
    webhookSecret: pasted().min(24, "Choose a longer one: at least 24 characters"),
  }),
  sms: z.object({
    provider: z.enum(["2factor", "msg91"]),
    apiKey: pasted(),
    senderId: pasted(20).nullable(),
    signInTemplate: pasted(60),
    hotelFormTemplate: pasted(60).nullable(),
    entityId: pasted(60).nullable(),
    /** Whether clients still see their sign-in code on the screen as well (D-147). */
    showsCodes: yesOrNo,
  }),
  whatsapp: z.object({
    accessToken: pasted(),
    phoneNumberId: pasted(40).regex(/^\d+$/, "This is a number, from Meta’s page"),
    /** Signs what Meta reports back; without it no report is believed (D-439). */
    appSecret: pasted().nullable(),
    /** A word of AMPM's own, given to Meta with the address, by which the address is known to be AMPM's. */
    verifyToken: pasted(100).nullable(),
  }),
  expo: z.object({
    accessToken: pasted(),
    /** Whether AMPM sends notifications to phones: it takes Apple's and Google's own keys in Expo first. */
    sendsPush: yesOrNo,
  }),
} as const;

/** The parts of a set that are secret; the rest may be shown again. */
export const SECRET_KEY_FIELDS: Readonly<Record<ProviderKeySet, readonly string[]>> = {
  email: ["apiKey", "webhookSecret"],
  payments: ["keySecret", "webhookSecret"],
  sms: ["apiKey"],
  whatsapp: ["accessToken", "appSecret", "verifyToken"],
  expo: ["accessToken"],
};

/**
 * Where on the API Meta reports what became of a WhatsApp message (D-439). The Developer page shows the whole address, to
 * be pasted at Meta.
 *
 * @example
 * const address = `${apiUrl}${WHATSAPP_WEBHOOK_PATH}`;
 */
export const WHATSAPP_WEBHOOK_PATH = "/notifications/webhooks/whatsapp";

/** The parts of a set in the order they are asked for. */
export const providerKeyFields = (set: ProviderKeySet): readonly string[] =>
  Object.keys(PROVIDER_KEY_VALUES[set].shape);

const mobile = z.string().regex(/^\+[1-9]\d{7,14}$/, "Write it with the country code: +91…");

/**
 * New keys for one set. What is left out stays as it is saved, null empties what may be empty. With SMS goes a mobile that
 * gets one real message before anything is saved: a provider says of its key, sender and template only that way.
 *
 * @example
 * saveProviderKeys.parse({ set: "whatsapp", values: { accessToken: "EAAB…" }, code: "123456" });
 */
export const saveProviderKeys = z.discriminatedUnion("set", [
  z.object({ set: z.literal("email"), values: PROVIDER_KEY_VALUES.email.partial(), code }),
  z.object({ set: z.literal("payments"), values: PROVIDER_KEY_VALUES.payments.partial(), code }),
  z.object({
    set: z.literal("sms"),
    values: PROVIDER_KEY_VALUES.sms.partial(),
    testMobile: mobile,
    code,
  }),
  z.object({ set: z.literal("whatsapp"), values: PROVIDER_KEY_VALUES.whatsapp.partial(), code }),
  z.object({ set: z.literal("expo"), values: PROVIDER_KEY_VALUES.expo.partial(), code }),
]);
export type SaveProviderKeys = z.infer<typeof saveProviderKeys>;

/** Takes the portal's keys of one set away: the server's own hold again, where it has some. */
export const removeProviderKeys = z.object({ set: providerKeySet, code });
export type RemoveProviderKeys = z.infer<typeof removeProviderKeys>;

/** One part of a set as the page shows it: a secret by its last four characters, anything else whole. */
export const providerKeyPart = z.object({
  name: z.string(),
  isSecret: z.boolean(),
  /** Null while it is not set. */
  shown: z.string().nullable(),
});
export type ProviderKeyPart = z.infer<typeof providerKeyPart>;

export const providerKeySetView = z.object({
  set: providerKeySet,
  /** Pasted here, set on the server itself, or nowhere yet. */
  source: z.enum(["portal", "server", "none"]),
  /** False when what was pasted here can't be opened any more: it has to be pasted again. */
  isReadable: z.boolean(),
  parts: z.array(providerKeyPart),
  savedAt: isoDateTime.nullable(),
  savedBy: z.string().nullable(),
});
export type ProviderKeySetView = z.infer<typeof providerKeySetView>;

export const providerKeys = z.object({
  sets: z.array(providerKeySetView),
  /** Whether a change asks for the code of the authenticator app. */
  asksForCode: z.boolean(),
});
export type ProviderKeys = z.infer<typeof providerKeys>;

/**
 * A secret by its end, never enough of it to use: "…4f2a". A short one shows nothing.
 *
 * @example
 * endOfKey("re_9aXk4f2a"); // "…4f2a"
 */
export function endOfKey(value: string): string {
  return value.length < 12 ? "…" : `…${value.slice(-4)}`;
}
