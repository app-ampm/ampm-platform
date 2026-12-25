"use client";

import { RsvpErrorPage } from "@/features/rsvp/rsvp-error-page";

interface RsvpErrorProps {
  readonly error: unknown;
  readonly retry: () => void;
}

/** Next's error boundary for the guest pages: their own frame and language stay, with a way to try again (D-160). */
export default function RsvpError({ error, retry }: RsvpErrorProps) {
  return <RsvpErrorPage error={error} retry={retry} />;
}
