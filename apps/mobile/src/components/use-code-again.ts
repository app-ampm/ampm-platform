import { useEffect, useState } from "react";

import { isAppError } from "@ampm/core";

/** What the server says of the code itself; none when it refused for another reason. */
const refusedCode = (failure: unknown): string | undefined =>
  isAppError(failure) && failure.code === "validation_failed"
    ? failure.details?.find(({ path }) => path === "code")?.message
    : undefined;

export interface CodeAgain {
  /** Whether this sign-in has a code at all; the local one of development has none. */
  readonly isAsked: boolean;
  readonly code: string;
  readonly error: string | undefined;
  readonly type: (code: string) => void;
  /** What to send along, or null while the code isn't whole, which its field then says. */
  readonly take: () => { readonly code?: string } | null;
  /** Puts a refused code on its field, and answers whether that is what the refusal was about. */
  readonly refused: (failure: unknown) => boolean;
}

/**
 * The code of the authenticator app beside a question, empty again each time the question opens.
 *
 *   const again = useCodeAgain(board.asksForCode, isOpen);
 *   const code = again.take();
 *   if (code) start({ kind: "roll_back", ...code });
 */
export function useCodeAgain(isAsked: boolean, isOpen: boolean): CodeAgain {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  useEffect(() => {
    setCode("");
    setError(undefined);
  }, [isOpen]);
  return {
    ...{ isAsked, code, error },
    type: (next) => {
      setCode(next);
      setError(undefined);
    },
    take: () => {
      if (!isAsked) return {};
      if (code.length === 6) return { code };
      setError("Six digits");
      return null;
    },
    refused: (failure) => {
      const words = refusedCode(failure);
      setCode("");
      setError(words);
      return words !== undefined;
    },
  };
}
