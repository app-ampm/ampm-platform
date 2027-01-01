"use client";

import { useRouter } from "next/navigation";
import { useStartRsvp } from "@ampm/api-client";
import { RSVP_NOTICES } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { NoticeDisclosure } from "@/components/form/notice-disclosure";
import { StepHeading } from "@/components/form/step-heading";
import { WaitButton } from "@/components/form/wait-button";

import { HelpLink } from "./contact-card";
import { CoupleName, coupleSize } from "./couple-name";
import type { OpenInvitation } from "./flow";
import { InvitationFrame } from "./invitation-frame";
import { LanguageSwitch } from "./language-switch";
import { useRsvpCopy } from "./rsvp-copy";
import { longDay, placeOf, weddingDays } from "./rsvp-format";
import { RsvpGate } from "./rsvp-gate";
import { useRsvpLanguage } from "./rsvp-language";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { sessionOf } from "./rsvp-session";
import { useRefused } from "./use-refused";

const HEADING = "rsvp-welcome";

/**
 * The invitation's one button. A household's own link knows who it is for, so pressing it opens their household; on a
 * link that many hold the next page asks. Whoever said already that the household is theirs goes on where they were.
 */
function useReply({ scope, secret }: OpenInvitation) {
  const router = useRouter();
  const { flow } = useRsvpSite();
  const { session } = flow.state;
  const start = useStartRsvp();
  const { refused, onError } = useRefused();
  const reply = () => {
    if (session?.isConfirmed) return router.push(RSVP_ROUTES.coming);
    if (session !== null || scope !== "household") return router.push(RSVP_ROUTES.household);
    return start.mutate(
      { token: secret },
      {
        onSuccess: (found) => {
          flow.setSession(sessionOf(found));
          router.push(RSVP_ROUTES.household);
        },
        onError,
      },
    );
  };
  return { reply, isOpening: start.isPending, notice: refused.notice };
}

/** Whose wedding, where and when, and by which day AMPM hopes to hear. */
function Invitation({ side, wedding }: OpenInvitation) {
  const { greeting, welcome, locale } = useRsvpCopy();
  const { name, replyBy } = wedding;
  return (
    <>
      <p lang="hi" className={cn(textStyles({ variant: "greeting" }), "lg:text-3xl")}>
        {greeting}
      </p>
      <StepHeading
        id={HEADING}
        title={<CoupleName name={name} />}
        isFocusedOnShow={false}
        className={cn("max-w-full", coupleSize(name, "invitation"))}
      />
      <p className={cn(textStyles({ variant: "subheading" }), "text-pretty lg:text-lg")}>
        {welcome.invites({ side, place: placeOf(wedding), days: weddingDays(wedding, locale) })}
      </p>
      <p className={cn(textStyles({ tone: "body" }), "text-pretty text-md lg:text-lg")}>
        {welcome.lead}
        {replyBy ? (
          <span className={cn(textStyles({ variant: "subheading" }), "text-md lg:text-lg")}>
            {` ${welcome.replyBy(longDay(replyBy, locale))}`}
          </span>
        ) : null}
      </p>
    </>
  );
}

/** Who reads the reply, and AMPM's whole notice behind its words on the same line where there is room. */
function Private() {
  const { welcome } = useRsvpCopy();
  const { language } = useRsvpLanguage();
  return (
    <div className="flex w-full flex-wrap items-center gap-x-2">
      <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "lg:text-sm")}>
        {welcome.private}
      </p>
      <NoticeDisclosure
        look="quiet"
        summary={welcome.notice}
        parts={RSVP_NOTICES[language].parts}
      />
    </div>
  );
}

function Welcome({ invitation }: { readonly invitation: OpenInvitation }) {
  const { welcome, errors } = useRsvpCopy();
  const { state } = useRsvpSite().flow;
  const { reply, isOpening, notice } = useReply(invitation);
  // Why the guest is back here (their session ended), until something newer is said.
  const said = notice ?? (state.notice === null ? null : { message: state.notice, retryAt: null });
  return (
    <InvitationFrame city={invitation.wedding.city} headingId={HEADING} corner={<LanguageSwitch />}>
      <Invitation {...invitation} />
      {said ? <NoticeCard notice={said} /> : null}
      <div className="flex w-full max-w-full flex-col lg:w-80">
        <WaitButton
          onClick={reply}
          isBusy={isOpening}
          retryAt={said?.retryAt ?? null}
          words={state.session?.isConfirmed ? welcome.goOn : welcome.reply}
          busyWords={welcome.opening}
          waitWords={errors.retryIn}
        />
      </div>
      <Private />
      <HelpLink contact={invitation.contact} />
    </InvitationFrame>
  );
}

/** GR-01, the invitation a link opens (ARsvp1), and GR-08 for one that no longer does. */
export function RsvpWelcomePage() {
  return <RsvpGate>{(invitation) => <Welcome invitation={invitation} />}</RsvpGate>;
}
