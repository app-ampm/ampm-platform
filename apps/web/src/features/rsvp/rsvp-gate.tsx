import type { ReactNode } from "react";
import { cn, skeletonStyles, textStyles } from "@ampm/ui/styles";

import { WaitButton } from "@/components/form/wait-button";

import type { OpenInvitation, RsvpNotice } from "./flow";
import { ReadInOther } from "./language-switch";
import { LinkGone } from "./link-gone";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpSite } from "./rsvp-provider";

/** The page while its link opens, or the household is read. */
export function RsvpLoading() {
  const line = (width: string) => (
    <div key={width} aria-hidden className={cn(skeletonStyles({ shape: "text" }), width)} />
  );
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-5 pt-16">
      <p role="status" className={textStyles({ variant: "bodySmall", tone: "muted" })}>
        {useRsvpCopy().loading}
      </p>
      {["h-10 w-2/3", "w-4/5", "w-full", "w-1/2"].map(line)}
    </div>
  );
}

/** The link couldn't be opened for now; Try again waits as long as the API asked for. */
export function Unreachable({
  notice,
  onRetry,
}: {
  readonly notice: RsvpNotice;
  readonly onRetry: () => void;
}) {
  const { unreachable, errors } = useRsvpCopy();
  return (
    <PictureSheet
      picture="tree"
      headingId="rsvp-unreachable"
      title={unreachable.title}
      lead={notice.message}
      isAlert
    >
      <div className="flex w-full max-w-full flex-col lg:w-80">
        <WaitButton
          onClick={onRetry}
          retryAt={notice.retryAt}
          words={errors.retry}
          busyWords={errors.retry}
          waitWords={errors.retryIn}
        />
      </div>
      <ReadInOther />
    </PictureSheet>
  );
}

/** The page opened by its bare address: the way in is the message the invitation came in. */
function NoLink() {
  const { noLink } = useRsvpCopy();
  return (
    <PictureSheet picture="tree" headingId="rsvp-no-link" title={noLink.title} lead={noLink.body}>
      <ReadInOther />
    </PictureSheet>
  );
}

/**
 * What every guest page starts with: the page itself once its link is open, and otherwise where the link stands.
 *
 *   <RsvpGate>{(invitation) => <Welcome invitation={invitation} />}</RsvpGate>
 */
export function RsvpGate({
  children,
}: {
  readonly children: (invitation: OpenInvitation) => ReactNode;
}) {
  const { state, reopen } = useRsvpSite().flow;
  const { phase } = state;
  switch (phase.kind) {
    case "opening":
      return <RsvpLoading />;
    case "no_link":
      return <NoLink />;
    case "unreachable":
      return <Unreachable notice={phase.notice} onRetry={reopen} />;
    case "gone":
      return <LinkGone {...phase} />;
    case "open":
      return children(phase.invitation);
  }
}
