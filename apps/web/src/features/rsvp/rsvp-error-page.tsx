"use client";

import { ErrorPage, type ErrorPageProps } from "@/features/errors/error-page";

import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_ROUTES } from "./rsvp-routes";

/** A guest page that failed, in the page's language, with the invitation as the way out. */
export function RsvpErrorPage(props: Pick<ErrorPageProps, "error" | "retry">) {
  const { broken } = useRsvpCopy();
  return <ErrorPage {...props} scope="page" words={broken} homeHref={RSVP_ROUTES.welcome} />;
}
