import { useSyncExternalStore } from "react";

import { useIsOnline } from "@ampm/api-client";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { updatesQuestion, type UpdatesQuestion } from "@/navigation/updates-question";

function titleOf(count: UpdatesQuestion["count"]): string {
  if (count === null) return "Something may not have reached AMPM";
  return count === 1 ? "One update hasn’t reached AMPM" : `${count} updates haven’t reached AMPM`;
}

function updatesLost(count: UpdatesQuestion["count"], isOnline: boolean): string {
  if (count === null)
    return "What AMPM hasn’t got yet is only on this phone, and signing out loses it.";
  const [are, them, theyAre] =
    count === 1 ? ["It is", "it", "it is"] : ["They are", "them", "they are"];
  const wait = isOnline
    ? `Stay signed in for a moment and ${theyAre} sent.`
    : `Stay signed in and ${theyAre} sent as soon as there is a signal.`;
  return `${are} only on this phone, and signing out loses ${them}. ${wait}`;
}

function whatIsLost({ count, hasPage }: UpdatesQuestion, isOnline: boolean): string {
  return [
    updatesLost(count, isOnline),
    hasPage ? "What isn’t saved on the page you have open is lost too." : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Asks before a sign-out loses updates that only this phone has (AC-33.6, D-415). Mounted once, beside every page.
 *
 *   <UpdatesQuestionHost />
 */
export function UpdatesQuestionHost() {
  const { getState, subscribe, close } = updatesQuestion;
  const question = useSyncExternalStore(subscribe, getState, getState);
  const isOnline = useIsOnline();
  // The words stay while the sheet goes away.
  const shown = useLast(question);
  if (shown === null) return null;
  const signOut = (): void => {
    close();
    shown.leave();
  };
  return (
    <ConfirmSheet
      open={question !== null}
      onClose={close}
      title={titleOf(shown.count)}
      description={whatIsLost(shown, isOnline)}
      confirmLabel="Sign out anyway"
      cancelLabel="Stay signed in"
      destructive
      onConfirm={signOut}
      testID="updates-question"
    />
  );
}
