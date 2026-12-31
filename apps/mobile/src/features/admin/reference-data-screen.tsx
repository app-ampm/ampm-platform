import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { UseQueryResult } from "@tanstack/react-query";

import { useReferenceData, useStaffAccess } from "@ampm/api-client";
import type { ReferenceDataView } from "@ampm/core";
import { ListItem, QueryErrorState, Row, Screen, Stack, Text } from "@ampm/ui";

import { OpenRow } from "@/components/open-row";
import { PageColumns } from "@/components/page-columns";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { useOpenPart } from "@/components/use-open-part";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { ChecklistTemplatePanel } from "./checklist-template-panel";
import { FunctionTypesPanel } from "./function-types-panel";
import { LeadSourcesPanel } from "./lead-sources-panel";
import { QuestionnairePanel } from "./questionnaire-panel";
import { STAYS_NOTE } from "./reference-data.format";
import { RowsLoading } from "./rows-loading";
import { ServiceTypesPanel } from "./service-types-panel";
import { SettingsHeader } from "./settings-header";
import { useLists, type ListKey, type ListLine } from "./use-lists";

/** Finance reads the lists; only the Super Admin changes them. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

interface ListRowsProps {
  readonly data: ReferenceDataView;
  readonly openKey: ListKey;
  /** The lists whose changes wait to be saved. */
  readonly unsaved: ReadonlySet<ListKey>;
  readonly onOpen: (key: ListKey) => void;
}

/** After a list's name: that its changes are not saved, and how many choices it has. */
function RowEnd({ count, isUnsaved }: Pick<ListLine, "count"> & { readonly isUnsaved: boolean }) {
  return (
    <Row gap={4}>
      {isUnsaved ? <StatusMark tone="danger" label="Not saved yet" /> : null}
      {count === undefined ? null : <Text className="text-md tabular-nums">{count}</Text>}
    </Row>
  );
}

const spoken = ({ title, count }: ListLine): string =>
  count === undefined ? title : `${title}, ${count}`;

/** Every list with its first few choices and how many it has; what vendors do is kept with the vendors. */
function ListRows({ data, openKey, unsaved, onOpen }: ListRowsProps) {
  const link = usePageLink();
  const { rows, vendors } = useLists(data);
  return (
    <Stack gap={5}>
      <RowList>
        {rows.map((row) => (
          <OpenRow
            key={row.key}
            title={row.title}
            subtitle={row.line}
            trailing={<RowEnd count={row.count} isUnsaved={unsaved.has(row.key)} />}
            isOpen={row.key === openKey}
            onPress={() => onOpen(row.key)}
            accessibilityLabel={
              unsaved.has(row.key) ? `${spoken(row)}, not saved yet` : spoken(row)
            }
            testID={`list-${row.key}`}
          />
        ))}
        {vendors ? (
          <ListItem
            tone="plain"
            title={vendors.title}
            subtitle={vendors.line}
            trailing={<RowEnd count={vendors.count} isUnsaved={false} />}
            showChevron
            {...link("/vendors/categories")}
            accessibilityLabel={spoken(vendors)}
            testID="list-vendors"
          />
        ) : null}
      </RowList>
      <Text className="text-md">{STAYS_NOTE}</Text>
    </Stack>
  );
}

/** Which lists have changes that wait to be saved, and how each of them says so. */
function useUnsavedLists() {
  const [unsaved, setUnsaved] = useState<ReadonlySet<ListKey>>(new Set());
  const mark = useCallback((key: ListKey, isUnsaved: boolean): void => {
    setUnsaved((now) => {
      if (now.has(key) === isUnsaved) return now;
      const next = new Set(now);
      if (isUnsaved) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const checks = useCallback((is: boolean) => mark("checks", is), [mark]);
  const questions = useCallback((is: boolean) => mark("questions", is), [mark]);
  return { unsaved, checks, questions };
}

interface ListsProps {
  readonly data: ReferenceDataView;
  readonly canEdit: boolean;
}

/**
 * The lists, and the open one beside them. All of them stay on the page, the others hidden: what was changed in one and
 * not saved yet waits there while another is looked at.
 */
function Lists({ data, canEdit }: ListsProps) {
  const [openKey, setOpenKey] = useState<ListKey>("sources");
  const { part, show } = useOpenPart();
  const { unsaved, ...tell } = useUnsavedLists();
  const panels: readonly (readonly [ListKey, ReactNode])[] = [
    ["sources", <LeadSourcesPanel key="s" sources={data.leadSources} canEdit={canEdit} />],
    ["services", <ServiceTypesPanel key="t" services={data.serviceTypes} canEdit={canEdit} />],
    ["functions", <FunctionTypesPanel key="f" canEdit={canEdit} />],
    ["checks", <ChecklistTemplatePanel key="c" canEdit={canEdit} onUnsaved={tell.checks} />],
    ["questions", <QuestionnairePanel key="q" canEdit={canEdit} onUnsaved={tell.questions} />],
  ];
  const onOpen = (key: ListKey): void => {
    setOpenKey(key);
    show();
  };
  return (
    <PageColumns
      look="close"
      ratio={1.1}
      main={<ListRows {...{ data, openKey, unsaved, onOpen }} />}
      side={
        <View ref={part}>
          {panels.map(([key, panel]) => (
            <View key={key} className={key === openKey ? "" : "hidden"}>
              {panel}
            </View>
          ))}
        </View>
      }
    />
  );
}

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
  return <Lists data={data.data} canEdit={canEdit} />;
}

export interface ReferenceDataScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The lists people pick from (ALists, TW-93, D-237): how leads find AMPM, the services it offers and which of them
 * cost extra, the kinds of function a wedding has, the checks before each, and what Sales asks a new lead. The server is the gate:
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
      header={<SettingsHeader title="Lists" subtitle="The choices people pick from in forms" />}
    >
      <ListsBody data={data} canEdit={canEdit} />
    </Screen>
  );
}
