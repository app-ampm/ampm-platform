import { describe, expect, it } from "vitest";

import type { Env } from "../../../env.js";
import {
  WhatsappCloudTransport,
  whatsappTransportFor,
  type WhatsappFetch,
} from "./whatsapp-cloud.transport.js";
import { whatsappRef } from "./whatsapp-events.js";
import { WhatsappProviderError, type WhatsappTemplateMessage } from "./whatsapp.adapter.js";

/*
 * Offline contract tests for Meta's Cloud API (D-438): the exact request, how its answers are read, and that no failure
 * carries the token, the number or a value. The shapes follow Meta's own pages ("Send messages", "Utility templates",
 * "Error codes"). A live test waits for AMPM's WhatsApp Business account.
 */

const MESSAGE: WhatsappTemplateMessage = {
  to: "+919876543210",
  templateName: "ampm_account_active",
  params: ["Synthetic Person"],
  templateKey: "client_account.reinstated",
};
const SECRETS = ["test-access-token", "9876543210", "Synthetic Person"];

function transport(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn: WhatsappFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  };
  return {
    sender: new WhatsappCloudTransport("test-access-token", "106540352242922", fetchFn),
    calls,
  };
}

async function failureOf(work: Promise<unknown>): Promise<WhatsappProviderError> {
  const error: unknown = await work.then(
    () => null,
    (caught: unknown) => caught,
  );
  if (!(error instanceof WhatsappProviderError)) throw new Error("expected a provider error");
  for (const secret of SECRETS) expect(`${error.message} ${error.stack}`).not.toContain(secret);
  return error;
}

const ACCEPTED = { messaging_product: "whatsapp", messages: [{ id: "wamid.HBgL" }] };
const refusal = (code: number) => ({ error: { message: `(#${code}) for 919876543210`, code } });

describe("WhatsappCloudTransport", () => {
  it("gives an authentication template its code twice: in the text and on the button (D-442)", async () => {
    const { sender, calls } = transport(200, ACCEPTED);
    const code = "482913";
    await sender.sendTemplate({
      ...{ to: "+447911123456", templateName: "ampm_sign_in_code" },
      ...{ params: [code], copyCode: code, templateKey: "auth.client_otp" },
    });
    const parameters = [{ type: "text", text: code }];
    expect(JSON.parse(String(calls[0]?.init.body))).toMatchObject({
      to: "447911123456",
      template: {
        components: [
          { type: "body", parameters },
          { type: "button", sub_type: "url", index: "0", parameters },
        ],
      },
    });
  });

  it("posts the approved template and its values from AMPM's number, the token in the header only", async () => {
    const { sender, calls } = transport(200, ACCEPTED);
    const { providerRef } = await sender.sendTemplate(MESSAGE);
    // Meta's reports are matched by it (D-439), and Meta's own id, which spells out the number, is kept nowhere.
    expect(providerRef).toBe(whatsappRef("wamid.HBgL"));
    expect(providerRef).not.toContain("wamid");
    const [call] = calls;
    expect(call?.url).toBe("https://graph.facebook.com/v27.0/106540352242922/messages");
    expect(call?.init.method).toBe("POST");
    expect(new Headers(call?.init.headers).get("authorization")).toBe("Bearer test-access-token");
    expect(JSON.parse(String(call?.init.body))).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "919876543210",
      type: "template",
      template: {
        name: "ampm_account_active",
        language: { code: "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: "Synthetic Person" }] }],
      },
    });
  });

  it("asks for a Hindi template in Hindi, and sends no values where a template has none", async () => {
    const { sender, calls } = transport(200, ACCEPTED);
    await sender.sendTemplate({ ...MESSAGE, templateName: "ampm_guest_update_hi", params: [] });
    expect(JSON.parse(String(calls[0]?.init.body)).template).toEqual({
      name: "ampm_guest_update_hi",
      language: { code: "hi" },
    });
  });

  it("takes a template that is not approved, or a number not on WhatsApp, as final", async () => {
    for (const code of [132001, 132015, 131026]) {
      const error = await failureOf(transport(400, refusal(code)).sender.sendTemplate(MESSAGE));
      expect(error).toMatchObject({ code: `whatsapp_${code}`, permanent: true });
    }
  });

  it("tries again after a limit, a refused token, an outage or an answer it can't read", async () => {
    for (const [status, code] of [
      [429, 130429],
      [401, 190],
      [500, 131000],
    ] as const) {
      const error = await failureOf(transport(status, refusal(code)).sender.sendTemplate(MESSAGE));
      expect(error).toMatchObject({ code: `whatsapp_${code}`, permanent: false });
    }
    const odd = await failureOf(transport(502, "<html>").sender.sendTemplate(MESSAGE));
    expect(odd).toMatchObject({ code: "whatsapp_502", permanent: false });
    const offline = new WhatsappCloudTransport("test-access-token", "1", async () => {
      throw new Error("connect 919876543210");
    });
    expect(await failureOf(offline.sendTemplate(MESSAGE))).toMatchObject({
      code: "whatsapp_network",
      permanent: false,
    });
  });

  it("is there only once both its keys are", () => {
    const env = (changes: Partial<Env>) => changes as Env;
    expect(whatsappTransportFor(env({}))).toBeNull();
    expect(
      whatsappTransportFor(env({ WHATSAPP_ACCESS_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" })),
    ).toBeInstanceOf(WhatsappCloudTransport);
  });
});
