import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffAccess } from "@ampm/api-client";
import type { NotificationTemplates } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RowsLoading } from "./rows-loading";

/** The capability a Super Admin needs to change a message; Finance may read them but not write. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

export interface TemplatesGateProps {
  readonly query: UseQueryResult<NotificationTemplates>;
  /** The page, once the messages are there, and whether the reader may change them. */
  readonly children: (templates: NotificationTemplates, canEdit: boolean) => ReactNode;
}

/**
 * The messages for their page, or why they are not there: still loading, the session over, none yet.
 *
 *   <TemplatesGate query={query}>{(templates, canEdit) => <Messages … />}</TemplatesGate>
 */
export function TemplatesGate({ query, children }: TemplatesGateProps) {
  const goToSignIn = useGoToSignIn();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  if (query.isPending) return <RowsLoading testID="notification-templates-loading" />;
  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the messages",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (Object.keys(query.data).length === 0) {
    return (
      <EmptyState
        title="No messages yet"
        description="The words of every message AMPM sends show here."
      />
    );
  }
  return children(query.data, canEdit);
}
