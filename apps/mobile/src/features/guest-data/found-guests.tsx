import { useFoundGuests } from "@ampm/api-client";
import { GUEST_DATA_SEARCH_MIN, type FoundGuest } from "@ampm/core";
import { EmptyState, QueryErrorState, Stack, Text } from "@ampm/ui";

import { RowsLoading } from "@/features/admin/rows-loading";
import { useGoToSignIn } from "@/navigation/sign-in";

import { FoundGuestsTable } from "./found-guests-table";

/** Before the first two letters: who can be found here. */
function Start() {
  return (
    <EmptyState
      icon="search"
      title="Who is asking?"
      description="Type their name, their number or their email address. You also find whoever was taken off a list."
      testID="guest-data-start"
    />
  );
}

function Nobody() {
  return (
    <EmptyState
      reason="noMatch"
      title="We hold nobody like that"
      description="Try part of the name, or a few digits of the number they were invited on."
      testID="guest-data-none"
    />
  );
}

export interface FoundGuestsProps {
  readonly words: string;
  readonly onOpen: (guest: FoundGuest) => void;
}

/**
 * Whom the words find on any wedding, or what to type.
 *
 *   <FoundGuests words={words} onOpen={open} />
 */
export function FoundGuests({ words, onOpen }: FoundGuestsProps) {
  const goToSignIn = useGoToSignIn();
  const found = useFoundGuests(words);
  if (words.trim().length < GUEST_DATA_SEARCH_MIN) return <Start />;
  if (found.isPending) return <RowsLoading testID="guest-data-loading" />;
  if (found.isError) {
    return (
      <QueryErrorState
        error={found.error}
        onRetry={() => void found.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to find a guest" }}
      />
    );
  }
  const { items, isMore } = found.data;
  if (items.length === 0) return <Nobody />;
  return (
    <Stack gap={3}>
      <FoundGuestsTable rows={items} onOpen={onOpen} />
      {isMore ? (
        <Text tone="muted">There are more. Type more of the name to find them.</Text>
      ) : null}
    </Stack>
  );
}
