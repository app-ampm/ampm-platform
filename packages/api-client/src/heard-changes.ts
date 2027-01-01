import type { ApiClient } from "./client";

/** Told of each change (anything but a read), by its method and address, and whether AMPM made it. */
export type OnChange = (change: string, isMade: boolean) => void;

/**
 * The client, telling of each change it sends before whoever sent it hears: a page's "Could not save" can then go once
 * the same change went through.
 *
 *   const client = withHeardChanges(createApiClient(asked), changes.heard);
 */
export function withHeardChanges(client: ApiClient, onChange: OnChange): ApiClient {
  const tell = async <T>(change: string, sent: Promise<T>): Promise<T> => {
    try {
      const made = await sent;
      onChange(change, true);
      return made;
    } catch (error) {
      onChange(change, false);
      throw error;
    }
  };
  return {
    ...client,
    request: (path, options) => {
      const { method = "GET" } = options;
      const sent = client.request(path, options);
      return method === "GET" ? sent : tell(`${method} ${path}`, sent);
    },
    upload: (path, options) => tell(`POST ${path}`, client.upload(path, options)),
  };
}
