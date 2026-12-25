"use client";

import { ErrorPage } from "@/features/errors/error-page";

interface RsvpErrorProps {
  readonly error: unknown;
  readonly retry: () => void;
}

/** Next's error boundary for the guest pages: their own frame stays, with a way to try again (D-160). */
export default function RsvpError({ error, retry }: RsvpErrorProps) {
  return <ErrorPage error={error} retry={retry} scope="page" />;
}
