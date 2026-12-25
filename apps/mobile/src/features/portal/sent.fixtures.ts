/* Test helper: an API that also writes down what a family sent to it. */

export interface Sent {
  readonly path: string;
  readonly body: unknown;
}

/**
 * The same API, with every POST kept in the order it came.
 *
 *   const { fetch, sent } = writingDown(portalApi(me, handlers));
 */
export function writingDown(api: typeof fetch): {
  readonly fetch: typeof fetch;
  readonly sent: readonly Sent[];
} {
  const sent: Sent[] = [];
  return {
    sent,
    fetch: (input, init) => {
      if (init?.method === "POST") {
        const url = input instanceof Request ? input.url : String(input);
        const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : null;
        sent.push({ path: new URL(url).pathname, body });
      }
      return api(input, init);
    },
  };
}
