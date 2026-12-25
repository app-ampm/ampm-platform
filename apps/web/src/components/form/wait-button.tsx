import { formatCountdown } from "@ampm/core";

import { FormButton, type FormButtonProps } from "./form-button";
import { useCountdown } from "./use-countdown";

export interface WaitButtonProps extends Omit<FormButtonProps, "children"> {
  /** When the API said the call may be made again (Retry-After), on this device's clock; null for none. */
  readonly retryAt: number | null;
  /** The button's words, its words while its call runs, and those of the wait ("Try again in 0:42"). */
  readonly words: string;
  readonly busyWords: string;
  readonly waitWords: (left: string) => string;
}

/**
 * A FormButton the API's wait holds back: while it runs, the button is the kit's dashed pill and counts
 * the wait down in its words ("Try again in 0:42"), once a second; then it says its own words again.
 *
 *   <WaitButton type="submit" retryAt={notice?.retryAt ?? null} words="Continue" busyWords="Checking…"
 *     waitWords={(left) => `Try again in ${left}`} />
 */
export function WaitButton({
  retryAt,
  words,
  busyWords,
  waitWords,
  isDisabled = false,
  isBusy = false,
  ...button
}: WaitButtonProps) {
  const left = useCountdown(retryAt);
  const isWaiting = left > 0;
  return (
    <FormButton {...button} isBusy={isBusy} isDisabled={isDisabled || isWaiting}>
      {isBusy ? busyWords : isWaiting ? waitWords(formatCountdown(left)) : words}
    </FormButton>
  );
}
