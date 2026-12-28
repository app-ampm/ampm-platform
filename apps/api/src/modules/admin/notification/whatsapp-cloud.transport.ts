import { z } from "zod";

import type { Env } from "../../../env.js";
import { whatsappRef } from "./whatsapp-events.js";
import {
  WhatsappProviderError,
  type WhatsappTemplateMessage,
  type WhatsappTransport,
} from "./whatsapp.adapter.js";

/*
 * WhatsApp through Meta's own Cloud API (T-4, D-438), over plain HTTP. Contract:
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages
 */

/** The version of Meta's API every WhatsApp request is written for; a version lasts about two years. */
export const META_API_URL = "https://graph.facebook.com/v27.0";
const TIMEOUT_MS = 10_000;

/** The fetch the transport uses; the contract tests inject a fake. */
export type WhatsappFetch = (url: string, init: RequestInit) => Promise<Response>;

/** Meta's final no to one message: its template, its values or its person. Any other failure is tried again. */
const PERMANENT: ReadonlySet<number> = new Set([
  130403, // AMPM blocked this person
  130472, // left out as part of one of Meta's experiments
  131008,
  131009,
  131021,
  131026, // a value is missing or wrong, the same number, or not on WhatsApp
  131047,
  131049,
  131050,
  131051, // outside what may be sent to this person now
  131063,
  132000,
  132001,
  132005,
  132007,
  132012,
  132015,
  132016,
  132018, // the template or its values
]);

const accepted = z.object({ messages: z.array(z.object({ id: z.string().min(1) })).min(1) });
const refused = z.object({ error: z.object({ code: z.number() }) });

/** Templates are approved in English, and again in Hindi under the same name with `_hi` (whatsapp-templates.md). */
const languageOf = (template: string) => (template.endsWith("_hi") ? "hi" : "en");

/** The code on the button of an authentication template: `url` is Meta's name for it even where it copies. */
const copyButton = (code: string) => ({
  type: "button",
  sub_type: "url",
  index: "0",
  parameters: [{ type: "text", text: code }],
});

function bodyFor({ to, templateName, params, copyCode }: WhatsappTemplateMessage) {
  const parameters = params.map((text) => ({ type: "text", text }));
  const components = [
    ...(parameters.length > 0 ? [{ type: "body", parameters }] : []),
    ...(copyCode === undefined ? [] : [copyButton(copyCode)]),
  ];
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: to.replace(/^\+/, ""),
    type: "template",
    template: {
      name: templateName,
      language: { code: languageOf(templateName) },
      ...(components.length > 0 ? { components } : {}),
    },
  };
}

/**
 * One template message through Meta's Cloud API. An error holds Meta's code alone: never the number, the values, the token
 * or Meta's own words, which can quote them. Nor does the reference: Meta's id for the message spells out the number.
 *
 * @example
 * const whatsapp = new TemplateWhatsappAdapter(new WhatsappCloudTransport(token, phoneNumberId), logger);
 */
export class WhatsappCloudTransport implements WhatsappTransport {
  constructor(
    private readonly accessToken: string,
    private readonly phoneNumberId: string,
    private readonly fetchFn: WhatsappFetch = fetch,
  ) {}

  async sendTemplate(message: WhatsappTemplateMessage): Promise<{ readonly providerRef: string }> {
    const response = await this.post(message);
    const answer: unknown = await response.json().catch(() => null);
    const sent = accepted.safeParse(answer);
    const [first] = sent.success ? sent.data.messages : [];
    if (response.ok && first) return { providerRef: whatsappRef(first.id) };
    const no = refused.safeParse(answer);
    if (!no.success) throw new WhatsappProviderError(`whatsapp_${response.status}`, false);
    const { code } = no.data.error;
    throw new WhatsappProviderError(`whatsapp_${code}`, PERMANENT.has(code));
  }

  private async post(message: WhatsappTemplateMessage): Promise<Response> {
    try {
      return await this.fetchFn(`${META_API_URL}/${this.phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.accessToken}`,
        },
        body: JSON.stringify(bodyFor(message)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new WhatsappProviderError("whatsapp_network", false);
    }
  }
}

/** WhatsApp as it is set, or null while it has no keys: its notices then go by email (D-244). */
export function whatsappTransportFor(env: Env): WhatsappTransport | null {
  const { WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: number } = env;
  return token && number ? new WhatsappCloudTransport(token, number) : null;
}
