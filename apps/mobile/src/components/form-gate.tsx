import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useMe } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, type EmptyStateProps } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

export interface FormGateProps {
  /** The form page's title, kept over the sign-in or the refusal. */
  readonly title: string;
  readonly signInTitle: string;
  /** What opens the form, for an account that may not send it; absent when it may. */
  readonly closed?: Pick<EmptyStateProps, "icon" | "title" | "description" | "action"> | undefined;
  readonly children: ReactNode;
}

/**
 * Keeps a form from someone who cannot send it, before they have typed anything: signed out, they are
 * asked to sign in; on an account it is not open to, they are told what opens it. Any other trouble
 * reading `/me` leaves the form where it is, with what was typed: the server decides when it is sent.
 *
 *   <FormGate title="Ask AMPM" signInTitle="Sign in to write to AMPM">
 *     <NewConversation about={about} />
 *   </FormGate>
 */
export function FormGate({ title, signInTitle, closed, children }: FormGateProps) {
  const router = useRouter();
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const isSignedOut = isAppError(me.error) && me.error.code === "unauthenticated";
  if (!closed && !isSignedOut) return children;
  return (
    <Screen width="content" header={<ScreenHeader title={title} onBack={() => router.back()} />}>
      {isSignedOut ? (
        <QueryErrorState
          error={me.error}
          onSignIn={goToSignIn}
          signIn={{ title: signInTitle }}
          testID="form-gate"
        />
      ) : closed ? (
        <EmptyState {...closed} testID="form-gate" />
      ) : null}
    </Screen>
  );
}
