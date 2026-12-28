import { Redirect, useRouter } from "expo-router";
import { useEffect, useRef } from "react";

import { useEnterDemo } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, SignInLayout, Stack } from "@ampm/ui";

import { useAreaAhead } from "@/areas/use-area-ahead";
import { useIsSignedIn } from "@/lib/session";

import { InlineAlert } from "./inline-alert";
import { refusalText } from "./refusal-text";
import { useStartSession } from "./use-start-session";

const OPENING = {
  title: "Opening your demo",
  subtitle: "One moment. We’re taking you in.",
} as const;
const NOT_YET = {
  title: "Your demo is ready",
  subtitle: "We couldn’t take you in just now.",
} as const;
const SIGN_IN_INSTEAD = {
  title: "Welcome back to your demo",
  subtitle:
    "That way in worked once. Now sign in with the email or mobile you typed your code for.",
} as const;
const SIGNED_IN = {
  title: "Open the demo here?",
  subtitle:
    "You’re signed in to AMPM already. Opening the demo signs you out of it on this device.",
} as const;

/** The API's answers that settle an entry: it was used, it ran out, or it never was one. */
const SETTLED: readonly string[] = ["unauthenticated", "validation_failed"];

/**
 * Gives the entry in as soon as the page is there, once: a second time would find it used. Somebody who is signed in is
 * asked first, since a link with another person's entry would put them in that person's demo unseen.
 */
function useArrival(entry: string | undefined, isSignedIn: boolean) {
  const enter = useEnterDemo();
  const startSession = useStartSession();
  const given = useRef<string | undefined>(undefined);
  const isStarted = enter.variables?.entry === entry;
  const isAsking = isSignedIn && Boolean(entry) && !isStarted;
  const goIn = (): void => {
    if (!entry) return;
    given.current = entry;
    const onSuccess = ({ accessToken }: { accessToken: string }): void =>
      startSession(accessToken, "session");
    enter.mutate({ entry }, { onSuccess });
  };
  useEffect(() => {
    if (isAsking || given.current === entry) return;
    goIn();
  });
  const isSettled = isAppError(enter.error) && SETTLED.includes(enter.error.code);
  const isSpent = !entry || isSettled;
  return { goIn, isAsking, isSpent, error: enter.error, isPending: enter.isPending };
}

/**
 * Where the website sends somebody whose code just opened the demo (`/demo#token=…`, D-442): the one-time entry becomes
 * their session and the demo opens, with nothing to press. An entry that was used already, by the browser's Back or a kept
 * address, leads to the ordinary sign-in; whoever is still signed in goes straight on. Whoever is signed in when a new
 * entry comes chooses which of the two to keep.
 * Reachable signed out.
 *
 *   <DemoArrivalScreen entry={token} />
 */
export function DemoArrivalScreen({ entry }: { readonly entry: string | undefined }) {
  const router = useRouter();
  const isSignedIn = useIsSignedIn();
  const { goIn, isAsking, isSpent, error, isPending } = useArrival(entry, isSignedIn);
  useAreaAhead("client");
  if (isSpent && isSignedIn) return <Redirect href="/" />;
  if (isSpent) {
    return (
      <SignInLayout testID="demo-arrival" audience="client" {...SIGN_IN_INSTEAD}>
        <Button fullWidth size="lg" onPress={() => router.replace("/sign-in")}>
          Sign in
        </Button>
      </SignInLayout>
    );
  }
  if (isAsking) {
    return (
      <SignInLayout testID="demo-arrival" audience="client" {...SIGNED_IN}>
        <Stack gap={3}>
          <Button fullWidth size="lg" onPress={() => router.replace("/")}>
            Stay signed in
          </Button>
          <Button fullWidth variant="secondary" size="lg" onPress={goIn}>
            Open the demo
          </Button>
        </Stack>
      </SignInLayout>
    );
  }
  return (
    <SignInLayout testID="demo-arrival" audience="client" {...(error ? NOT_YET : OPENING)}>
      <Stack gap={4}>
        <InlineAlert text={refusalText(error, "Check your connection and try again.")} />
        <Button fullWidth size="lg" loading={isPending} onPress={goIn}>
          {error ? "Try again" : "Open the demo"}
        </Button>
      </Stack>
    </SignInLayout>
  );
}
