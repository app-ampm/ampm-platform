import type { ReactNode } from "react";

import { useConfigurations } from "@ampm/api-client";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { toConfigEntries, type ConfigEntry } from "./configuration.format";
import { RowsLoading } from "./rows-loading";

export interface RulesGateProps {
  /** The page, once the stored settings are there and there are some. */
  readonly children: (entries: readonly ConfigEntry[]) => ReactNode;
}

/**
 * The stored settings for the page of rules, or why they are not there: still loading, the session over, nothing yet.
 *
 *   <RulesGate>{(entries) => <Rules entries={entries} />}</RulesGate>
 */
export function RulesGate({ children }: RulesGateProps) {
  const goToSignIn = useGoToSignIn();
  const query = useConfigurations();
  if (query.isPending) return <RowsLoading testID="configuration-loading" />;
  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the rules",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  const entries = toConfigEntries(query.data);
  if (entries.length === 0) {
    return <EmptyState title="No rules yet" description="The limits AMPM works by show here." />;
  }
  return children(entries);
}
