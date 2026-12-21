import type { ReactNode } from "react";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { MAIN_ID, SkipLink } from "./skip-link";

/**
 * The marketing site's frame around a page: the skip link, the top bar, the page in <main> and the
 * footer. The (site) group's layout draws it around every marketing page, and the not-found page around
 * itself; the hotel form has a frame of its own.
 *
 *   <SiteFrame>{children}</SiteFrame>
 */
export function SiteFrame({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <div className="relative isolate flex min-h-screen flex-col overflow-x-clip">
        <SiteHeader />
        <main id={MAIN_ID} className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
      </div>
    </>
  );
}
