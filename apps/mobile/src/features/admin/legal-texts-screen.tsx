import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { UseQueryResult } from "@tanstack/react-query";

import { useLegalDocuments, useStaffAccess } from "@ampm/api-client";
import type { LegalDocumentAdminList, LegalDocumentAdminView, LegalDocumentKind } from "@ampm/core";
import { QueryErrorState, Screen } from "@ampm/ui";

import { OpenRow } from "@/components/open-row";
import { PageColumns } from "@/components/page-columns";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { useOpenPart } from "@/components/use-open-part";
import { useGoToSignIn } from "@/navigation/sign-in";

import { LegalTextPanel } from "./legal-text-panel";
import {
  LEGAL_TEXTS,
  legalMark,
  publishedLine,
  unpublishedLine,
  versionsOf,
} from "./legal-texts.format";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";

/** Finance reads the legal texts; only the Super Admin drafts and publishes. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

interface TextsProps {
  readonly items: readonly LegalDocumentAdminView[];
  readonly canEdit: boolean;
}

/** The three texts, and the open one beside them. */
function Texts({ items, canEdit }: TextsProps) {
  const [open, setOpen] = useState<LegalDocumentKind>("privacy");
  const { part, show } = useOpenPart();
  return (
    <PageColumns
      look="close"
      ratio={1}
      main={
        <RowList>
          {LEGAL_TEXTS.map(({ value, label }) => {
            const versions = versionsOf(items, value);
            const mark = legalMark(versions);
            const line = versions.inForce
              ? publishedLine(versions.inForce)
              : unpublishedLine(value);
            return (
              <OpenRow
                key={value}
                title={label}
                subtitle={line}
                footer={<StatusMark {...mark} />}
                isOpen={value === open}
                onPress={() => {
                  setOpen(value);
                  show();
                }}
                accessibilityLabel={`${label}: ${mark.label}. ${line}`}
                testID={`legal-text-row-${value}`}
              />
            );
          })}
        </RowList>
      }
      side={
        <View ref={part}>
          <LegalTextPanel
            key={open}
            kind={open}
            versions={versionsOf(items, open)}
            canEdit={canEdit}
          />
        </View>
      }
    />
  );
}

interface BodyProps {
  readonly data: UseQueryResult<LegalDocumentAdminList>;
  readonly canEdit: boolean;
}

function LegalBody({ data, canEdit }: BodyProps) {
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
  return <Texts items={data.data.items} canEdit={canEdit} />;
}

export interface LegalTextsScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The legal texts (after AMessages2, D-242): the privacy notice, the terms and the refund page the website shows. The
 * Super Admin writes the next version, sees it as the website lays it out, and publishes it; publishing a
 * privacy notice or terms asks everyone to accept it (D-231). Finance reads. The server is the gate.
 *
 *   <LegalTextsScreen tabBar={<AppTabBar />} />
 */
export function LegalTextsScreen({ tabBar }: LegalTextsScreenProps) {
  const data = useLegalDocuments();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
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
      <LegalBody data={data} canEdit={canEdit} />
    </Screen>
  );
}
