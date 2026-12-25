"use client";

import { useRouter } from "next/navigation";
import { useStartRsvp } from "@ampm/api-client";
import { RSVP_NOTICES } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { NoticeDisclosure } from "@/components/form/notice-disclosure";
import { StepHeading } from "@/components/form/step-heading";
import { WaitButton } from "@/components/form/wait-button";

import { HelpLink } from "./contact-card";
import type { OpenInvitation } from "./flow";
import { LanguageSwitch } from "./language-switch";
import { PictureSheet } from "./picture-sheet";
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
  return (
    <>
      <p lang="hi" className={textStyles({ variant: "greeting", tone: "alert", align: "center" })}>
        {greeting}
      </p>
      <StepHeading id={HEADING} title={wedding.name} isFocusedOnShow={false} />
      <p className={cn(textStyles({ weight: "semibold", align: "center" }), "text-pretty")}>
        {welcome.invites({ side, place: placeOf(wedding), days: weddingDays(wedding, locale) })}
      </p>
      <p
        className={cn(
          textStyles({ variant: "bodySmall", tone: "muted", align: "center" }),
          "text-pretty",
        )}
      >
        {[
          welcome.lead,
          ...(wedding.replyBy ? [welcome.replyBy(longDay(wedding.replyBy, locale))] : []),
        ].join(" ")}
      </p>
    </>
  );
}

function Welcome({ invitation }: { readonly invitation: OpenInvitation }) {
  const { welcome, errors } = useRsvpCopy();
  const { language } = useRsvpLanguage();
  const { state } = useRsvpSite().flow;
  const { reply, isOpening, notice } = useReply(invitation);
  // Why the guest is back here (their session ended), until something newer is said.
  const said = notice ?? (state.notice === null ? null : { message: state.notice, retryAt: null });
  return (
    <PictureSheet city={invitation.wedding.city} headingId={HEADING} corner={<LanguageSwitch />}>
      <Invitation {...invitation} />
      {said ? <NoticeCard notice={said} /> : null}
      <WaitButton
        onClick={reply}
        isBusy={isOpening}
        retryAt={said?.retryAt ?? null}
        words={state.session?.isConfirmed ? welcome.goOn : welcome.reply}
        busyWords={welcome.opening}
        waitWords={errors.retryIn}
      />
      <p className={textStyles({ variant: "bodySmall", tone: "muted", align: "center" })}>
        {welcome.private}
      </p>
      <div className="w-full">
        <NoticeDisclosure summary={welcome.notice} parts={RSVP_NOTICES[language].parts} />
      </div>
      <HelpLink contact={invitation.contact} />
    </PictureSheet>
  );
}

/** GR-01, the invitation a link opens (Rsvp-1-Welcome), and GR-08 for one that no longer does. */
export function RsvpWelcomePage() {
  return <RsvpGate>{(invitation) => <Welcome invitation={invitation} />}</RsvpGate>;
}
