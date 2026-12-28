import { formatMoment, type ProviderKeySet, type ProviderKeySetView } from "@ampm/core";
import type { IconName, StatusTone } from "@ampm/ui";

/* What the Developer page's keys say (D-436): each provider, what AMPM needs of it, and where to find it. */

export interface KeyFieldWords {
  readonly label: string;
  readonly help: string;
  /** `text` for one that is no secret, `switch` for yes or no, `pick` for one of two. */
  readonly kind?: "text" | "switch" | "pick" | undefined;
  readonly placeholder?: string | undefined;
  readonly isOptional?: boolean | undefined;
}

export interface KeySetWords {
  readonly name: string;
  /** Who it is with. */
  readonly provider: string;
  readonly icon: IconName;
  /** What AMPM does with it. */
  readonly use: string;
  /** What happens when "Save" is pressed, before anything is saved. */
  readonly trial: string;
  readonly fields: Readonly<Record<string, KeyFieldWords>>;
}

export const SMS_PROVIDERS = [
  { value: "2factor", label: "2Factor" },
  { value: "msg91", label: "MSG91" },
] as const;

export const KEY_SETS: Readonly<Record<ProviderKeySet, KeySetWords>> = {
  email: {
    name: "Email",
    provider: "Resend",
    icon: "mail",
    use: "Every email AMPM sends: invites, new passwords, notices and receipts.",
    trial:
      "AMPM sends one email to your own address first, and saves the keys only if it goes out.",
    fields: {
      apiKey: { label: "API key", help: "In Resend, under API Keys. It starts with re_" },
      from: {
        label: "Sent from",
        help: "The domain must be verified in Resend",
        kind: "text",
        placeholder: "e.g. AMPM <hello@example.com>",
      },
      webhookSecret: {
        label: "Webhook secret",
        help: "In Resend, under Webhooks. It tells AMPM which emails came back. It starts with whsec_",
        isOptional: true,
      },
    },
  },
  payments: {
    name: "Payments",
    provider: "Razorpay",
    icon: "credit-card",
    use: "Clients pay for their plan with cards, UPI and net banking.",
    trial:
      "AMPM asks Razorpay whether the key and its secret belong together, and saves them only if they do.",
    fields: {
      keyId: {
        label: "Key ID",
        help: "In Razorpay, under Account and settings, API keys. It starts with rzp_live_",
        kind: "text",
      },
      keySecret: { label: "Key secret", help: "Razorpay shows it once, when the key is made" },
      webhookSecret: {
        label: "Webhook secret",
        help: "The secret you chose for the webhook in Razorpay, at least 24 characters. It can’t be tried from here",
      },
    },
  },
  sms: {
    name: "SMS",
    provider: "2Factor or MSG91",
    icon: "smartphone",
    use: "The codes clients sign in with.",
    trial:
      "AMPM sends one real message to the mobile below, and saves the keys only if it is accepted.",
    fields: {
      provider: { label: "Provider", help: "Who sends the messages", kind: "pick" },
      apiKey: { label: "API key", help: "On the provider’s page, under API keys" },
      senderId: {
        label: "Sender ID",
        help: "The six letters registered for DLT. 2Factor needs it",
        kind: "text",
        isOptional: true,
      },
      signInTemplate: {
        label: "Template for sign-in codes",
        help: "The ID of the approved message, from the provider’s page",
        kind: "text",
      },
      hotelFormTemplate: {
        label: "Template for hotels’ forms",
        help: "Only if hotels get their code by SMS",
        kind: "text",
        isOptional: true,
      },
      entityId: {
        label: "DLT entity ID",
        help: "The number of AMPM’s own registration",
        kind: "text",
        isOptional: true,
      },
      showsCodes: {
        label: "Also show the code on the screen",
        help: "Only until the messages arrive reliably. Once off, it can’t be turned on again here",
        kind: "switch",
      },
    },
  },
  whatsapp: {
    name: "WhatsApp",
    provider: "Meta",
    icon: "message",
    use: "Notices to clients and guests, once Meta has approved the message texts.",
    trial:
      "AMPM asks Meta whether the token may use this number, and whether the app secret goes with it, and saves them only if so.",
    fields: {
      accessToken: {
        label: "Access token",
        help: "In Meta’s business settings, under System users. Choose one that never ends",
      },
      phoneNumberId: {
        label: "Phone number ID",
        help: "In WhatsApp Manager, under API setup. It is a long number, not the phone number",
        kind: "text",
      },
      appSecret: {
        label: "App secret",
        help: "In Meta’s app, under App settings, Basic. It proves that a delivery report is Meta’s",
        isOptional: true,
      },
      verifyToken: {
        label: "Verify token",
        help: "A word you make up, without spaces. Meta asks for the same one beside the address",
        isOptional: true,
      },
    },
  },
  expo: {
    name: "Phone apps",
    provider: "Expo",
    icon: "package",
    use: "Sends updates and new apps to phones, and notifications.",
    trial: "AMPM asks Expo whether the token may see its app, and saves it only if it may.",
    fields: {
      accessToken: {
        label: "Access token",
        help: "On expo.dev, in AMPM’s own account, under Access tokens",
      },
      sendsPush: {
        label: "Send notifications to phones",
        help: "Apple’s and Google’s own keys have to be in Expo first",
        kind: "switch",
      },
    },
  },
};

/** What the WhatsApp card says of Meta's delivery reports (D-439), before and after they can be set up. */
export const REPORT_WORDS = {
  missing:
    "Meta can’t tell AMPM yet which messages did not arrive, so nobody hears of those. Add the app secret and the verify token, and the address to give Meta shows here.",
  title: "Address for delivery reports",
  help: "In Meta’s app, under WhatsApp, Configuration: paste it as the callback URL with your verify token, then subscribe to “messages”. A message Meta can’t deliver then goes by email.",
} as const;

/** A part this app has no words for keeps its own name: a newer server may know one more. */
export const fieldWords = (set: ProviderKeySet, name: string): KeyFieldWords =>
  KEY_SETS[set].fields[name] ?? { label: name, help: "" };

/** The chip on a set's card. */
export function keySetStatus({ source, isReadable }: ProviderKeySetView): {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon?: null;
} {
  if (!isReadable) return { label: "Paste it again", tone: "danger" };
  if (source === "portal") return { label: "In use", tone: "success" };
  if (source === "server") return { label: "In use, set on the server", tone: "success" };
  return { label: "Not set", tone: "neutral", icon: null };
}

/** Who pasted a set and when; null for the server's own. */
export const savedWords = ({ savedAt, savedBy }: ProviderKeySetView): string | null =>
  savedAt ? `Pasted by ${savedBy ?? "someone"}, ${formatMoment(savedAt)}` : null;

/** How a part reads on the card: yes or no for a switch, a provider by its name. */
export function shownWords(set: ProviderKeySet, name: string, shown: string | null): string | null {
  if (shown === null) return null;
  const { kind } = fieldWords(set, name);
  if (kind === "switch") return shown === "true" ? "Yes" : "No";
  if (kind === "pick") return SMS_PROVIDERS.find(({ value }) => value === shown)?.label ?? shown;
  return shown;
}

/** What taking a set away does, said before it happens. */
export function removalWords(set: ProviderKeySet): string {
  const back = "AMPM then uses the keys set on the server itself, if there are any.";
  if (set === "email") return `${back} Without them, no email goes out.`;
  if (set === "payments") return `${back} Without them, clients can’t pay on the portal.`;
  if (set === "sms") return `${back} Without them, clients get no code by SMS.`;
  if (set === "whatsapp") return `${back} Without them, those notices go by email.`;
  return `${back} Without them, phones get no updates or notifications.`;
}
