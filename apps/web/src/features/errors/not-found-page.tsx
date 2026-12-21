import { ButtonLink } from "@/components/site";

import { NOT_FOUND_CONTENT as COPY } from "./errors-content";
import { StatusPage } from "./status-page";

/**
 * Any address the site has no page for (and any page that calls `notFound()`), inside the site's
 * frame, so the top bar and the footer still lead on. Next answers it with a 404 and a noindex. The gold
 * action starts again from the home page; the second opens the destinations.
 *
 *   export default function NotFound() {
 *     return <NotFoundPage />;
 *   }
 */
export function NotFoundPage() {
  return (
    <StatusPage
      scene="dunes"
      title={COPY.title}
      body={COPY.body}
      actions={
        <>
          <ButtonLink href="/" size="xl" fullWidth>
            {COPY.home}
          </ButtonLink>
          <ButtonLink href="/destinations" variant="secondary" size="xl" fullWidth>
            {COPY.destinations}
          </ButtonLink>
        </>
      }
    />
  );
}
