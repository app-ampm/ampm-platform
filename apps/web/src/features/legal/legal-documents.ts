import { publicLegalDocument, type LegalDocumentKind, type PublicLegalDocument } from "@ampm/core";
import { z } from "zod";

import { env } from "@/env";

/** How long the site reuses a legal text before asking the API again, in seconds. */
export const LEGAL_REVALIDATE_SECONDS = 300;

/** A slow API must not hold the page: past this, the read gives up. */
const TIMEOUT_MS = 3000;

/** The fetch the reader uses; injectable so tests need no network. */
export type LegalFetch = (input: string, init: RequestInit) => Promise<Response>;

const envelope = z.object({ data: publicLegalDocument });

/**
 * The version in force of a legal text (D-242), or null while the Super Admin has published none (the
 * API's 404): the page then shows its holding text. Any other failure throws, and the site's error page
 * offers to try again rather than show a placeholder in place of a text that exists.
 *
 *   const privacy = await fetchLegalDocument("privacy");
 */
export async function fetchLegalDocument(
  kind: LegalDocumentKind,
  request: LegalFetch = fetch,
): Promise<PublicLegalDocument | null> {
  const response = await request(`${env.NEXT_PUBLIC_API_URL}/legal/public/${kind}`, {
    next: { revalidate: LEGAL_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The legal text could not be read (${response.status})`);
  return envelope.parse(await response.json()).data;
}
