import { PUSH_CHANNEL_ID } from "@ampm/core";
import { z } from "zod";

import { rebuiltOnChange } from "../../../common/provider-keys/rebuilt-on-change.js";
import type { Env } from "../../../env.js";
import type { PushMessage, PushOutcome, PushTransport, PushTransportNow } from "./push.adapter.js";

/*
 * Expo's push service behind `PushTransport` (D-245), over its plain HTTP API: Expo holds AMPM's Apple
 * and Google keys and hands each push on. Contract:
 * https://docs.expo.dev/push-notifications/sending-notifications/
 */

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push";
const TIMEOUT_MS = 10_000;

/** The fetch the transport uses; the contract tests inject a fake. */
export type PushFetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * A whole request Expo refused, as a bare code (`expo_unauthorized`, `expo_503`, `push_network`): never
 * the token, the text or Expo's message, which can quote a token.
 */
export class PushProviderError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PushProviderError";
  }
}

const refused = z.object({
  status: z.literal("error"),
  details: z.object({ error: z.string() }).partial().nullish(),
});
const ticket = z.union([z.object({ status: z.literal("ok"), id: z.string().min(1) }), refused]);
const receipt = z.union([z.object({ status: z.literal("ok") }), refused]);
const sendAnswer = z.object({ data: z.array(ticket) });
const receiptsAnswer = z.object({ data: z.record(z.string(), receipt) });
const failedAnswer = z.object({ errors: z.array(z.object({ code: z.string() })).min(1) });

function refusalOf(answer: z.infer<typeof refused>): PushOutcome {
  return { ok: false, code: answer.details?.error ?? "unknown" };
}

async function bodyOf(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export class ExpoPushTransport implements PushTransport {
  constructor(
    private readonly accessToken: string,
    private readonly fetchFn: PushFetch = fetch,
  ) {}

  async send(tokens: readonly string[], message: PushMessage): Promise<readonly PushOutcome[]> {
    // One message per phone, not one message to many: the answer then has a ticket for each, in order.
    const body = tokens.map((to) => ({
      to,
      title: message.title,
      body: message.body,
      data: message.data,
      sound: "default",
      channelId: PUSH_CHANNEL_ID,
      ...(message.collapseId ? { collapseId: message.collapseId } : {}),
    }));
    const { data } = await this.post("send", body, sendAnswer);
    return data.map((answer) =>
      answer.status === "ok" ? { ok: true, ticketId: answer.id } : refusalOf(answer),
    );
  }

  async receipts(ticketIds: readonly string[]): Promise<ReadonlyMap<string, PushOutcome>> {
    const { data } = await this.post("getReceipts", { ids: ticketIds }, receiptsAnswer);
    return new Map(
      Object.entries(data).map(([id, answer]): [string, PushOutcome] => [
        id,
        answer.status === "ok" ? { ok: true, ticketId: id } : refusalOf(answer),
      ]),
    );
  }

  private async post<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchFn(`${EXPO_PUSH_URL}/${path}`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: `Bearer ${this.accessToken}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new PushProviderError("push_network");
    }
    const answer = await bodyOf(response);
    const parsed = schema.safeParse(answer);
    if (response.ok && parsed.success) return parsed.data;
    const failed = failedAnswer.safeParse(answer);
    const code = failed.success ? failed.data.errors[0]?.code.toLowerCase() : response.status;
    throw new PushProviderError(`expo_${code}`);
  }
}

/** The configured push provider, or null while there is none (`PUSH_PROVIDER=console`), as the settings stand (D-436). */
export function pushTransportFor(env: Env): PushTransportNow {
  return rebuiltOnChange(env, ["PUSH_PROVIDER", "EXPO_ACCESS_TOKEN"], () =>
    env.PUSH_PROVIDER === "expo" && env.EXPO_ACCESS_TOKEN
      ? new ExpoPushTransport(env.EXPO_ACCESS_TOKEN)
      : null,
  );
}

/** Asked for the provider at each send and receipt check: a `PushTransportNow`. */
export const PUSH_TRANSPORT = Symbol("PUSH_TRANSPORT");
