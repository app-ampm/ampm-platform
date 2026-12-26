import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useReferenceData, useStaffAccess } from "@ampm/api-client";
import type { ReferenceDataView } from "@ampm/core";
import { Columns, QueryErrorState, Screen, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { ChecklistTemplatePanel } from "./checklist-template-panel";
import { FunctionTypesPanel } from "./function-types-panel";
import { LeadSourcesPanel } from "./lead-sources-panel";
import { QuestionnairePanel } from "./questionnaire-panel";
import { RowsLoading } from "./rows-loading";
import { ServiceTypesPanel } from "./service-types-panel";
import { SettingsHeader } from "./settings-header";

/** Finance reads the lists; only the Super Admin changes them. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

interface ListsBodyProps {
  readonly data: UseQueryResult<ReferenceDataView>;
  readonly canEdit: boolean;
}

function ListsBody({ data, canEdit }: ListsBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (data.isPending) return <RowsLoading testID="reference-data-loading" />;
  if (data.isError) {
    return (
      <QueryErrorState
        error={data.error}
        onRetry={() => void data.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the lists",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Columns>
        <LeadSourcesPanel sources={data.data.leadSources} canEdit={canEdit} />
        <ServiceTypesPanel services={data.data.serviceTypes} canEdit={canEdit} />
      </Columns>
      <FunctionTypesPanel canEdit={canEdit} />
      <ChecklistTemplatePanel canEdit={canEdit} />
      <QuestionnairePanel canEdit={canEdit} />
    </Stack>
  );
}

export interface ReferenceDataScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The lists people pick from (Admin-Lists, TW-93, D-237): how leads find AMPM, the services it offers and
 * which of them cost extra, the kinds of function a wedding has, the checks before
 * each, and what Sales asks a new lead. The server is the gate:
 * `admin.configurations.read` (Super Admin, Finance) to read, the Super Admin to change anything.
 *
 *   <ReferenceDataScreen tabBar={<AppTabBar />} />
 */
export function ReferenceDataScreen({ tabBar }: ReferenceDataScreenProps) {
  const data = useReferenceData();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Lists"
          subtitle="The choices people pick from across AMPM. Change a word here and it changes everywhere."
        />
      }
    >
      <ListsBody data={data} canEdit={canEdit} />
    </Screen>
  );
}
