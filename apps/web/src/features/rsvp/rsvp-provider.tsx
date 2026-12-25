"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ApiProvider, createQueryClient } from "@ampm/api-client";

import { env } from "@/env";

import { RSVP_TITLES } from "./rsvp-copy";
import { RsvpLanguageProvider } from "./rsvp-language";
import { useRsvpDraft, type RsvpDrafting } from "./use-rsvp-draft";
import { useRsvpFlow, type RsvpFlow } from "./use-rsvp-flow";

/** What every guest page shares. */
export interface RsvpSite extends Omit<RsvpDrafting, "load"> {
  readonly flow: RsvpFlow;
  /** The Turnstile widget's site key. */
  readonly siteKey: string;
}

/** The pages' shared state; a test provides its own. */
export const RsvpSiteContext = createContext<RsvpSite | null>(null);

function SiteHost({ children }: { readonly children: ReactNode }) {
  const { load, ...drafting } = useRsvpDraft();
  const flow = useRsvpFlow(load);
  const site: RsvpSite = { ...drafting, flow, siteKey: env.NEXT_PUBLIC_TURNSTILE_SITE_KEY };
  return <RsvpSiteContext.Provider value={site}>{children}</RsvpSiteContext.Provider>;
}

/**
 * The guest pages' state, for everything under /rsvp: the API through a provider of its own (the site has no staff or
 * client token; a guest's session goes with each call), the link, and the answers not sent yet. A call refused with
 * 429 is never tried again by itself, since the pages count the wait down.
 *
 *   <RsvpProvider>{children}</RsvpProvider>
 */
export function RsvpProvider({ children }: { readonly children: ReactNode }) {
  const [queryClient] = useState(() => createQueryClient({ retryRateLimited: false }));
  return (
    <ApiProvider baseUrl={env.NEXT_PUBLIC_API_URL} queryClient={queryClient}>
      <RsvpLanguageProvider titles={RSVP_TITLES}>
        <SiteHost>{children}</SiteHost>
      </RsvpLanguageProvider>
    </ApiProvider>
  );
}

/**
 * The guest pages' shared state, on a page under the layout.
 *
 *   const { flow, draft, answer } = useRsvpSite();
 */
export function useRsvpSite(): RsvpSite {
  const site = useContext(RsvpSiteContext);
  if (site === null) throw new Error("useRsvpSite() needs the guest pages' layout above it");
  return site;
}
