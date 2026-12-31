import { useEffect } from "react";

import { ButtonLink } from "@/components/site/button-link";

import type { PageErrorScope } from "./error-log";
import { ERROR_CONTENT as COPY, type ErrorWords } from "./errors-content";
import { RetryButton } from "./retry-button";
import { StatusPage } from "./status-page";
import { tellPageError } from "./tell";

export interface ErrorPageProps {
  /** What the page threw: an Error from a Server Component, or any value from a Client Component. */
  readonly error: unknown;
  /** Next's `retry`: fetch the failed page again and draw it. */
  readonly retry: () => void;
  readonly scope: PageErrorScope;
  /** Words of its own for pages in another language, and the way out they name; the site's and its home without. */
  readonly words?: ErrorWords;
  readonly homeHref?: string;
}

/**
 * What a page that throws shows instead of Next's bare error screen (app/error.tsx inside the site's
 * frame; app/global-error.tsx when the frame itself failed): what happened, never the raw error, with
 * "Try again" as the gold action and the home page as the way out. The error is logged once. Client
 * code: only the client error boundaries render it, and its `<title>` stands in for metadata, which
 * client boundaries cannot export.
 *
 *   <ErrorPage error={error} retry={retry} scope="page" />
 */
export function ErrorPage(props: ErrorPageProps) {
  const { error, retry, scope, words = COPY, homeHref = "/" } = props;
  useEffect(() => tellPageError(scope, error), [scope, error]);
  return (
    <>
      <title>{words.metaTitle}</title>
      <StatusPage
        scene="hills"
        title={words.title}
        body={words.body}
        actions={
          <>
            <RetryButton onRetry={retry}>{words.retry}</RetryButton>
            <ButtonLink href={homeHref} variant="secondary" size="xl" fullWidth>
              {words.home}
            </ButtonLink>
          </>
        }
      />
    </>
  );
}
