/* What each message to a wedding's guests is called, and when it goes out (Admin-Messages, D-372). No fetching. */

import type { MessageMeta } from "./wedding-message-names";

const KINDS = {
  save_the_date: { name: "Save the date", when: "When you send guests a save the date" },
  invitation: { name: "Wedding invitation", when: "When you send guests an invitation" },
  reminder: { name: "Reminder to reply", when: "When you remind guests to reply" },
  update: { name: "News for guests", when: "When you send guests an update" },
} as const;

/** In both languages a guest is written to in. */
export const GUEST_MESSAGES: Readonly<Record<string, MessageMeta>> = Object.fromEntries(
  Object.entries(KINDS).flatMap(([kind, { name, when }]) => [
    [`guest_message.${kind}`, { name, when }],
    [`guest_message.${kind}.hi`, { name: `${name}, in Hindi`, when }],
  ]),
);
