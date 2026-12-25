import { BotCheckField, botCheckStatusId } from "@/components/bot-check/bot-check-field";
import { WaitButton } from "@/components/form/wait-button";

import { useRsvpCopy } from "./rsvp-copy";
import { WHO_BOT_CHECK_ID, type WhoForm } from "./use-who-form";

/** The bot check under the fields. */
export function WhoCheck({ botCheck }: Pick<WhoForm, "botCheck">) {
  return (
    <BotCheckField
      id={WHO_BOT_CHECK_ID}
      copy={useRsvpCopy().botCheck}
      check={botCheck.check}
      containerRef={botCheck.ref}
      onRetry={botCheck.reset}
    />
  );
}

export interface WhoButtonProps extends Omit<WhoForm, "form"> {
  readonly words: string;
  readonly busyWords: string;
  readonly isBusy: boolean;
}

/** The form's button: it waits for the bot check, and counts down a wait the API asked for. */
export function WhoButton({ botCheck, refused, words, busyWords, isBusy }: WhoButtonProps) {
  return (
    <WaitButton
      type="submit"
      retryAt={refused.notice?.retryAt ?? null}
      isDisabled={botCheck.token === null}
      isBusy={isBusy}
      describedBy={botCheckStatusId(WHO_BOT_CHECK_ID)}
      words={words}
      busyWords={busyWords}
      waitWords={useRsvpCopy().errors.retryIn}
    />
  );
}
