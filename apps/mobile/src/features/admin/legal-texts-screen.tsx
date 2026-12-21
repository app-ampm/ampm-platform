import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useLegalDocuments, useStaffAccess } from "@ampm/api-client";
import type { LegalDocumentAdminList, LegalDocumentKind } from "@ampm/core";
import { QueryErrorState, Screen, SegmentedControl, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { LegalTextPanel } from "./legal-text-panel";
import { isLegalTab, LEGAL_TABS, versionsOf } from "./legal-texts.format";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";

/** Finance reads the legal texts; only the Super Admin drafts and publishes. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

interface BodyProps {
  readonly kind: LegalDocumentKind;
  readonly data: UseQueryResult<LegalDocumentAdminList>;
  readonly canEdit: boolean;
}

function LegalBody({ kind, data, canEdit }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (data.isPending) return <RowsLoading testID="legal-texts-loading" />;
  if (data.isError) {
    return (
      <QueryErrorState
        error={data.error}
        onRetry={() => void data.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the legal texts",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return (
    <LegalTextPanel kind={kind} versions={versionsOf(data.data.items, kind)} canEdit={canEdit} />
  );
}

export interface LegalTextsScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The legal texts (D-242): the privacy notice, the terms and the refund page the website shows. The
 * Super Admin writes the next version, sees it as the website lays it out, and publishes it; publishing a
 * privacy notice or terms asks everyone to accept it (D-231). Finance reads. The server is the gate.
 *
 *   <LegalTextsScreen tabBar={<AppTabBar />} />
 */
export function LegalTextsScreen({ tabBar }: LegalTextsScreenProps) {
  const data = useLegalDocuments();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  const [kind, setKind] = useState<LegalDocumentKind>("privacy");
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Legal texts"
          subtitle="The privacy notice, the terms and the refund page on AMPM’s website"
        />
      }
    >
      <Stack gap={4.5}>
        <SegmentedControl
          options={LEGAL_TABS}
          value={kind}
          onChange={(next) => {
            if (isLegalTab(next)) setKind(next);
          }}
          scrollable
          accessibilityLabel="Legal texts"
          testID="legal-texts-tabs"
        />
        <LegalBody kind={kind} data={data} canEdit={canEdit} />
      </Stack>
    </Screen>
  );
}
