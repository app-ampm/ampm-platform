import { useProviderKeys } from "@ampm/api-client";
import { Callout, QueryErrorState, Stack } from "@ampm/ui";

import { RowsLoading } from "@/features/admin/rows-loading";
import { useGoToSignIn } from "@/navigation/sign-in";

import { KeySetCard } from "./key-set-card";

/** The keys of the services AMPM works with (D-436), a card for each. */
export function KeysTab() {
  const goToSignIn = useGoToSignIn();
  const { data, isPending, error, refetch } = useProviderKeys();
  if (isPending) return <RowsLoading testID="developer-keys-loading" />;
  if (!data) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => void refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the keys" }}
        forbidden={{
          title: "Only for the Super Admin",
          description: "Nobody else can open this page.",
        }}
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Callout kind="info" title="Keys go in and never come out">
        AMPM keeps them locked away and shows only how each one ends. New keys are tried first, and
        work at once, without a new version.
      </Callout>
      {data.sets.map((view) => (
        <KeySetCard key={view.set} view={view} asksForCode={data.asksForCode} />
      ))}
    </Stack>
  );
}
