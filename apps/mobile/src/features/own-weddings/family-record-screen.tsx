import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";

import type { WeddingOf } from "@ampm/api-client";
import { capitalised, isAppError } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader } from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { OwnWeddingError } from "./own-wedding-error";

/** What was read of one record, as a query has it. */
interface RecordRead<T> {
  readonly data: T | undefined;
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

/** What a record's page is given of it once it is there. */
export interface FamilyRecordShown<T> {
  readonly projectId: string;
  readonly record: T;
  readonly onBack: () => void;
}

export interface FamilyRecordScreenProps<T> {
  readonly recordId: string;
  /** Which of their weddings it is for; the address may name none (`useWeddingOfDesign`). */
  readonly wedding: WeddingOf;
  readonly read: RecordRead<T>;
  /** The page with all of them, of this wedding. */
  readonly homeOf: (projectId: string) => Href;
  /** The weddings it was looked for in: the first is gone back to while its own is not known. */
  readonly projectIds: readonly string[];
  /** All of them, as they are called: "your designs". */
  readonly all: string;
  /** What is said of one that isn't theirs, or isn't there any more. */
  readonly notHere: { readonly title: string; readonly description: string };
  readonly loading: ReactNode;
  readonly tabBar?: ReactNode;
  /** Begins the test ids: `design` for `family-design-screen` and `design-not-here`. */
  readonly testID: string;
  readonly children: (shown: FamilyRecordShown<T>) => ReactNode;
}

const isGone = (error: Error | null): boolean => isAppError(error) && error.code === "not_found";

/**
 * The page of one thing the family was shown, a design, an invitation or a menu: the thing itself once it is read, and
 * until then that it is on its way, can't be reached, or isn't there.
 *
 *   <FamilyRecordScreen recordId={designId} wedding={wedding} read={design} homeOf={familyDesignsHref} … >
 *     {({ projectId, record, onBack }) => <FamilyDesign … />}
 *   </FamilyRecordScreen>
 */
export function FamilyRecordScreen<T>(props: FamilyRecordScreenProps<T>) {
  const { recordId, wedding, read, homeOf, projectIds, all, notHere, loading, tabBar } = props;
  const router = useRouter();
  const projectId = wedding.projectId ?? "";
  const home = homeOf(projectId || (projectIds[0] ?? ""));
  const onBack = useBackTo(home);
  const isMissing = wedding.projectId === null || isGone(read.error);
  if (read.data !== undefined && !isMissing)
    return (
      <KeepState key={recordId}>
        {props.children({ projectId, record: read.data, onBack })}
      </KeepState>
    );
  const error = wedding.error ?? read.error;
  const again = wedding.error ? wedding.refetch : () => void read.refetch();
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          title={capitalised(all)}
          onBack={onBack}
          backLabel={`Back to ${all}`}
        />
      }
      testID={`family-${props.testID}-screen`}
    >
      {isMissing ? (
        <EmptyState
          {...notHere}
          action={{ label: `See ${all}`, onPress: () => router.replace(home) }}
          testID={`${props.testID}-not-here`}
        />
      ) : error ? (
        <OwnWeddingError error={error} onRetry={again} />
      ) : (
        loading
      )}
    </Screen>
  );
}
