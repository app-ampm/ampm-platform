import {
  listInWords,
  type PhoneApp,
  type PhoneApps,
  type ProviderKeySetView,
  type ProviderKeys,
  type ServerReport,
} from "@ampm/core";

import type { Found } from "./attention-item";
import { KEY_SETS } from "./keys.words";
import { isPhoneBehind, lackingWords, phoneChanges } from "./phone-changes";
import { PLATFORM_WORDS } from "./updates.words";

/* What needs the Super Admin outside AMPM's own server: the phones by way of Expo, and the providers' keys (D-440). */

function phone(app: PhoneApp, report: ServerReport | null): Found {
  const name = PLATFORM_WORDS[app.platform];
  const about = { key: `phone-${app.platform}`, icon: "smartphone", to: "phones" } as const;
  if (app.making === "failed") {
    const detail = "The page of that try on expo.dev says why.";
    return { ...about, title: `Expo couldn’t make the last ${name} app`, detail };
  }
  const lacks = phoneChanges(app, report);
  if (!lacks || !isPhoneBehind(app, report)) return null;
  const title = `${lackingWords(lacks)} ${lacks.changes.length === 1 ? "waits" : "wait"} for the ${name} app`;
  const some = lacks.forNewApp.length === 1 ? "One of them changes" : "Some of them change";
  const detail = lacks.forNewApp.length
    ? `${some} the app itself, so it may need a new app and not just an update.`
    : "An update brings them. Nobody has to install anything.";
  return { ...about, title, detail };
}

const EXPO: Readonly<Record<Exclude<PhoneApps["state"], "known">, Found>> = {
  no_key: {
    ...{ key: "expo", icon: "key", to: "keys" },
    title: "Expo’s token is missing",
    detail: "With it the phone apps show up here and can be sent updates.",
  },
  key_refused: {
    ...{ key: "expo", icon: "key", to: "keys" },
    title: "Expo no longer takes AMPM’s token",
    detail: "Paste a new one. Until then the phones get no updates and no notifications.",
  },
  no_answer: {
    ...{ key: "expo", icon: "wifi-off", to: "phones", isPassing: true },
    title: "Expo doesn’t answer",
    detail: "How the phone apps stand shows up here once it does.",
  },
};

/** The phone apps, as far as Expo tells of them. */
export function phoneItems(
  phones: PhoneApps | undefined,
  report: ServerReport | null,
): readonly Found[] {
  if (!phones) return [];
  return phones.state === "known"
    ? phones.apps.map((app) => phone(app, report))
    : [EXPO[phones.state]];
}

const namesOf = (sets: readonly ProviderKeySetView[]): string =>
  listInWords(sets.map(({ set }) => KEY_SETS[set].name));

/** The keys that are missing or can't be opened. Expo's is spoken of with the phones. */
export function keyItems(keys: ProviderKeys | undefined): readonly Found[] {
  const sets = keys?.sets.filter(({ set }) => set !== "expo") ?? [];
  const closed = sets.filter(({ isReadable }) => !isReadable);
  const missing = sets.filter(({ source }) => source === "none");
  return [
    closed.length > 0
      ? {
          ...{ key: "keys-closed", icon: "lock", to: "keys" },
          title: `Paste these keys again: ${namesOf(closed)}`,
          detail: "The server can’t open the ones it has, so it does without them.",
        }
      : null,
    missing.length > 0
      ? {
          ...{ key: "keys-missing", icon: "key", to: "keys" },
          title: `No keys yet: ${namesOf(missing)}`,
          detail: "AMPM does without them until they are pasted.",
        }
      : null,
  ];
}
