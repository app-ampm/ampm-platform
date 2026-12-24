import { QueryErrorState } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

export interface OwnWeddingErrorProps {
  readonly error: Error;
  readonly onRetry: () => void;
}

/** A part of the wedding that could not be read; one that is not theirs is not there. */
export function OwnWeddingError({ error, onRetry }: OwnWeddingErrorProps) {
  const link = usePageLink();
  const goToSignIn = useGoToSignIn();
  return (
    <QueryErrorState
      error={error}
      onRetry={onRetry}
      onSignIn={goToSignIn}
      notFound={{
        title: "This wedding isn’t here",
        description: "The link may be old, or AMPM has taken you off it.",
        action: { label: "Go to your home", ...link("/portal") },
      }}
    />
  );
}
