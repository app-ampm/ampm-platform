import { useState } from "react";

/** One read, as far as whether it has an answer. */
export interface FailingRead {
  /** There is something to show, be it from before. */
  readonly hasAnswer: boolean;
  readonly error: Error | null;
}

/**
 * Why a read has nothing to show, kept while it is asked again. React Query forgets the error at each new try, so a
 * page that goes by it alone falls back to its loading shapes every time, and a list that could not be read looks
 * for that moment as if nothing were in it.
 *
 *   const failure = useFailure({ hasAnswer: late.data !== undefined, error: late.error });
 *   const isLoading = late.isLoading && failure === null;
 */
export function useFailure({ hasAnswer, error }: FailingRead): Error | null {
  const [kept, keep] = useState<Error | null>(null);
  const failure = hasAnswer ? null : (error ?? kept);
  if (failure !== kept) keep(failure);
  return failure;
}
