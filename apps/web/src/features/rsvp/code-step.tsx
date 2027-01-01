import { useState, type FormEvent } from "react";
import { useEnterRsvpCode, useRsvpWithoutCode } from "@ampm/api-client";
import { formatPhone, totpCode } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";
import { CodeField, useFocusFirstError } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";
import { ShownCode } from "@/components/form/shown-code";
import { WaitButton } from "@/components/form/wait-button";

import type { OpenInvitation } from "./flow";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { RSVP_ROUTES } from "./rsvp-routes";
import { sessionOf, type KeptCode, type KeptSession } from "./rsvp-session";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
import { useRefused } from "./use-refused";

/** Where the API hands the code over itself: never in production, so no guest reads these. */
const SHOWN = {
  shownTitle: "Your code",
  useShown: "Use this code",
  shownCaption: "Shown in development only.",
};

export interface CodeStepProps {
  readonly invitation: OpenInvitation;
  readonly code: KeptCode;
  /** The code itself, off the production server. */
  readonly screenCode?: string | undefined;
  readonly onFound: (session: KeptSession) => void;
  readonly onHeld: () => void;
  /** Back to the name and the number, for another code or a mistake in either. */
  readonly onAgain: () => void;
}

/** What was typed, and what a press does with it: opens the household, or says that no code came. */
function useCode({
  invitation: { secret: token },
  code: { ticket },
  onFound,
  onHeld,
}: Pick<CodeStepProps, "invitation" | "code" | "onFound" | "onHeld">) {
  const { said } = useRsvpCopy();
  const [typed, setTyped] = useState("");
  const enter = useEnterRsvpCode();
  const without = useRsvpWithoutCode();
  const { refused, onError, setErrors } = useRefused(["code"]);
  const ref = useFocusFirstError(refused.errors);
  const isBusy = enter.isPending || without.isPending;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    const read = totpCode.safeParse(typed);
    if (!read.success) return setErrors({ code: said(read.error.issues[0]?.message ?? "") });
    setErrors({});
    const onSuccess = (found: Parameters<typeof sessionOf>[0]) => onFound(sessionOf(found));
    enter.mutate({ token, ticket, code: read.data }, { onSuccess, onError });
  };
  const noCode = () => without.mutate({ token, ticket }, { onSuccess: onHeld, onError });
  const isTelling = without.isPending;
  return { form: { ref, onSubmit }, typed, setTyped, refused, noCode, isBusy, isTelling };
}

/** Where to look: said alike to whoever is on the list and whoever isn't, so it tells nobody who is invited. */
function SentTo({ phone, by }: Pick<KeptCode, "phone" | "by">) {
  const { code } = useRsvpCopy();
  const byMobile = by.find((way) => way !== "email");
  return (
    <p role="status" className={textStyles({ tone: "body" })}>
      {byMobile ? `${code.sent[byMobile](formatPhone(phone))} ${code.emailToo}` : code.emailOnly}
    </p>
  );
}

type Code = ReturnType<typeof useCode>;

/** Opens the household, or the two ways on for whoever has no code. */
function CodeButtons({ code, onAgain }: { readonly code: Code; readonly onAgain: () => void }) {
  const { code: words, errors } = useRsvpCopy();
  const { refused, isBusy, isTelling, noCode } = code;
  return (
    <div className="flex flex-col gap-3">
      <WaitButton
        type="submit"
        retryAt={refused.notice?.retryAt ?? null}
        isBusy={isBusy && !isTelling}
        isDisabled={isTelling}
        words={words.open}
        busyWords={words.opening}
        waitWords={errors.retryIn}
      />
      <FormButton
        variant="secondary"
        isWide
        onClick={noCode}
        isBusy={isTelling}
        isDisabled={isBusy}
      >
        {isTelling ? words.telling : words.none}
      </FormButton>
      <span className="flex justify-center pt-1">
        <FormButton variant="link" onClick={onAgain} isDisabled={isBusy}>
          {words.again}
        </FormButton>
      </span>
    </div>
  );
}

interface CodeInputProps extends Pick<CodeStepProps, "screenCode"> {
  readonly code: Code;
}

function CodeInput({ code: { typed, setTyped, refused }, screenCode }: CodeInputProps) {
  const { code } = useRsvpCopy();
  return (
    <>
      {screenCode ? (
        <ShownCode
          words={SHOWN}
          code={screenCode}
          isUsed={typed === screenCode}
          onUse={() => setTyped(screenCode)}
        />
      ) : null}
      <CodeField
        id="rsvp-code"
        label={code.field}
        value={typed}
        onChange={setTyped}
        required
        help={code.help}
        error={refused.errors["code"]}
      />
    </>
  );
}

/**
 * The code that opens a household on a link many hold (GR-02, AC-17.7, ARsvpCode), after the name and the number. Whoever has none
 * is the RSVP team's to confirm.
 */
export function CodeStep({ invitation, code: sent, screenCode, onAgain, ...then }: CodeStepProps) {
  const { code: words } = useRsvpCopy();
  const code = useCode({ invitation, code: sent, ...then });
  return (
    <RsvpShell
      step="household"
      headingId="rsvp-code-title"
      title={words.title}
      wedding={invitation.wedding}
      form={code.form}
      foot={<StepButtons backTo={RSVP_ROUTES.welcome} />}
    >
      <div className="flex max-w-lg flex-col gap-5">
        {code.refused.notice ? <NoticeCard notice={code.refused.notice} /> : null}
        <SentTo {...sent} />
        <CodeInput {...{ code, screenCode }} />
        <CodeButtons {...{ code, onAgain }} />
      </div>
    </RsvpShell>
  );
}
