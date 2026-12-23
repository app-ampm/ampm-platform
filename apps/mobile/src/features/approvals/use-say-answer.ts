import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useRefusalWords } from "@/features/own-weddings/use-refusal-words";

/** Why an answer did not count: the other of them was first, or AMPM took it back; or it was lost. */
const whyNot = (error: unknown): string =>
  isAppError(error) && error.code === "conflict"
    ? error.message
    : "Your answer didn’t reach us. Try again.";

/**
 * Says what came of an answer about a vendor or a design once AMPM has it, or why it did not count.
 *
 *   const say = useSayAnswer();
 *   say(answer.mutateAsync(body), "You said no to them.", close);
 */
export function useSayAnswer() {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  // The promise, not mutate's callbacks: those are dropped once the answer takes the vendor off the page.
  return (sent: Promise<unknown>, thanks: string, onDone: () => void): void =>
    void sent.then(
      () => {
        toast.show({ title: thanks, tone: "success" });
        onDone();
      },
      (error: unknown) => toast.show({ title: refusalWords(error, whyNot(error)), tone: "danger" }),
    );
}
