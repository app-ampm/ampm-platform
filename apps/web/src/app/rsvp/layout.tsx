import type { ReactNode } from "react";
import type { Metadata } from "next";

import { MAIN_ID } from "@/components/site/skip-link";
import { RsvpSkipLink } from "@/features/rsvp/language-switch";
import { RSVP_META } from "@/features/rsvp/rsvp-copy";
import { RsvpProvider } from "@/features/rsvp/rsvp-provider";

/**
 * Generic words only: a link's preview in a chat shows these, never whose wedding it is. The headers say the rest again
 * (no index, no referrer, no store: middleware.ts), and the link's secret never reaches the server that answers.
 */
export const metadata: Metadata = {
  ...RSVP_META,
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

/**
 * A guest's pages (D-364, D-367) on paper, without the site's navigation. One provider holds the link, the household
 * and the answers, so moving between the steps loses nothing.
 */
export default function RsvpLayout({ children }: { readonly children: ReactNode }) {
  return (
    <RsvpProvider>
      <RsvpSkipLink />
      <div className="on-paper flex min-h-screen flex-col bg-surface text-primary">
        <main id={MAIN_ID} className="flex flex-1 flex-col">
          {children}
        </main>
      </div>
    </RsvpProvider>
  );
}
