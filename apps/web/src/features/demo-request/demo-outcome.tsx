import type { ReactNode } from "react";

import { reachOf } from "@/components/contact/contact-request";
import { ENQUIRY_COPY } from "@/components/contact/enquiry-copy";
import { RequestReceived } from "@/components/contact/request-received";
import { CLIENT_SIGN_IN_URL } from "@/components/site/site-links";

import { DEMO_REQUEST_COPY as COPY } from "./demo-request-copy";
import { greetingName, type DemoState } from "./demo-request.state";
import { demoEntryUrl } from "./use-demo-request";

export interface DemoOutcomeProps {
  readonly state: Extract<DemoState, { readonly step: "done" }>;
  /** The photograph beside the words, rendered on the server. */
  readonly art: ReactNode;
}

/**
 * What the right code led to, in the form's place: the demo, which the page is already on its way to; a client's own
 * account; or a demo AMPM ended, whose owner is rung. The two last are said only to whoever proved the address theirs.
 *
 *   <DemoOutcome state={demo.state} art={receivedArt} />
 */
export function DemoOutcome({ state: { asked, opened }, art }: DemoOutcomeProps) {
  const first = greetingName(asked.request.name);
  const shared = { art, steps: [], reachVia: ENQUIRY_COPY.reachVia };
  if (opened.outcome === "ended")
    return (
      <RequestReceived
        {...shared}
        title={COPY.ended.title(first)}
        lead={COPY.ended.lead}
        reach={reachOf(asked.request)}
        purpose={COPY.ended.purpose}
        action={{ label: COPY.ended.action, href: "/destinations" }}
      />
    );
  const { title, lead, action } = opened.outcome === "open" ? COPY.open : COPY.client;
  const href = opened.outcome === "open" ? demoEntryUrl(opened.entry) : CLIENT_SIGN_IN_URL;
  return (
    <RequestReceived
      {...shared}
      title={title(first)}
      lead={lead}
      reach={null}
      purpose=""
      action={{ label: action, href }}
    />
  );
}
