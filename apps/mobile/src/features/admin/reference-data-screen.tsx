import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useReferenceData, useStaffAccess } from "@ampm/api-client";
import type { ReferenceDataView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, SegmentedControl, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AdminSectionNav } from "./admin-section-nav";
import { LeadSourcesPanel } from "./lead-sources-panel";
import { QuestionnairePanel } from "./questionnaire-panel";
import { isReferenceTab, REFERENCE_TABS, type ReferenceTab } from "./reference-data.format";
import { ServiceTypesPanel } from "./service-types-panel";

/** Finance reads reference data; only the Super Admin changes it. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

interface ListsBodyProps {
  readonly tab: Exclude<ReferenceTab, "questionnaire">;
  readonly data: UseQueryResult<ReferenceDataView>;
  readonly canEdit: boolean;
}

function ListsBody({ tab, data, canEdit }: ListsBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (data.isPending) return <Skeleton className="h-40 w-full" testID="reference-data-loading" />;
  if (data.isError) {
    return (
      <QueryErrorState
        error={data.error}
        onRetry={() => void data.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view reference data",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return tab === "sources" ? (
    <LeadSourcesPanel sources={data.data.leadSources} canEdit={canEdit} />
  ) : (
    <ServiceTypesPanel services={data.data.serviceTypes} canEdit={canEdit} />
  );
}

export interface ReferenceDataScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * TW-93 reference data (W7 slice 7d-1, D-237): the lead sources Sales file leads under, the service
 * types AMPM sells and whether each is charged on top of the plan, and the lead questionnaire. The
 * server is the gate: `admin.configurations.read` (Super Admin, Finance) to read, the Super Admin to
 * change anything.
 *
 *   <ReferenceDataScreen tabBar={<AppTabBar />} />
 */
export function ReferenceDataScreen({ tabBar }: ReferenceDataScreenProps) {
  const data = useReferenceData();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  const [tab, setTab] = useState<ReferenceTab>("sources");
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Admin console"
          title="Reference data"
          actions={<AdminSectionNav current="reference-data" />}
        />
      }
    >
      <Stack gap={4}>
        <SegmentedControl
          options={REFERENCE_TABS}
          value={tab}
          onChange={(next) => {
            if (isReferenceTab(next)) setTab(next);
          }}
          scrollable
          accessibilityLabel="Reference data"
          testID="reference-data-tabs"
        />
        {tab === "questionnaire" ? (
          <QuestionnairePanel canEdit={canEdit} />
        ) : (
          <ListsBody tab={tab} data={data} canEdit={canEdit} />
        )}
      </Stack>
    </Screen>
  );
}
