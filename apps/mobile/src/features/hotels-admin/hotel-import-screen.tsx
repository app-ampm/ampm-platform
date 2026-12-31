import { useState, type ReactNode } from "react";

import type { HotelImportKind, HotelImportResult } from "@ampm/core";
import {
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Stepper,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { ImportForm } from "./hotel-import-form";
import { ImportResult } from "./hotel-import-result";
import { ImportSide } from "./hotel-import-side";
import { importStep, IMPORT_STEPS, importTitle } from "./hotel-import.format";
import { useHotelImportForm, type HotelImportForm } from "./use-hotel-import-form";
import { useImportKinds, type ImportKinds } from "./use-import-kinds";

/** Before `/me` answers, when it failed, or for a staff member who may import nothing: no form to show. */
function ImportUnavailable({ access }: { readonly access: ImportKinds }) {
  const goToSignIn = useGoToSignIn();
  if (access.isPending) {
    return (
      <Stack gap={4.5} testID="hotel-import-loading">
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-80 w-full rounded-md" />
      </Stack>
    );
  }
  // A failed /me (an ended session, no network) leaves the role unknown, which is not a denial: offer
  // sign-in or a retry rather than tell a Hotel team member their role lacks the access.
  if (access.isError) {
    return (
      <QueryErrorState
        error={access.error}
        onRetry={access.retry}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to import",
          description: "Your session has ended. Sign in again to continue.",
        }}
        testID="hotel-import-error"
      />
    );
  }
  return (
    <EmptyState
      title="Nothing to import"
      description="Your role does not add hotels, rooms, venues or rates. A Super Admin can give it the access."
      testID="hotel-import-none"
    />
  );
}

/** The file while it is chosen or changed, with the last check under it; the result once there is one. */
function ImportSteps({
  form,
  kinds,
  kind,
}: {
  readonly form: HotelImportForm;
  readonly kinds: readonly HotelImportKind[];
  readonly kind: HotelImportKind;
}) {
  // The result the person went back to the file from; a new one opens again by itself.
  const [leftResult, setLeftResult] = useState<HotelImportResult | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const { result, isStale } = form;
  const startAgain = (): void => {
    setFileName(null);
    form.startAgain();
  };
  if (result !== null && result !== leftResult) {
    return (
      <PageColumns
        look="close"
        main={<ImportResult result={result} isStale={isStale} />}
        side={
          <ImportSide
            result={result}
            fileName={fileName}
            pending={form.pending}
            onImport={form.canImport ? form.runImport : undefined}
            onChangeFile={() => setLeftResult(result)}
            onStartAgain={startAgain}
          />
        }
      />
    );
  }
  return (
    <Stack gap={9}>
      <ImportForm
        form={form}
        kinds={kinds}
        kind={kind}
        fileName={fileName}
        setFileName={setFileName}
        onBackToResult={result && !isStale ? () => setLeftResult(null) : undefined}
      />
      {result && isStale ? <ImportResult result={result} isStale /> : null}
    </Stack>
  );
}

export interface HotelImportScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Bring in many hotels at once from a CSV (AImport, TW-25, D-181; Hotel team and Super Admin): hotels,
 * their rooms, their venues or their rates (into draft seasons, as hidden lines; D-184), whichever kinds
 * the staff member's grants allow. Choose a file or paste its rows, then **Check** it: that saves nothing
 * and says which rows are ready and which need a look, by row and column, as a list to download. **Add**
 * then saves the checked rows by the check's own job (it keeps 24 hours); on a record AMPM already has, a
 * blank cell leaves the value unchanged. The server is the gate. Going back to the file keeps what was
 * pasted.
 *
 *   <HotelImportScreen tabBar={<AppTabBar />} />
 */
export function HotelImportScreen({ tabBar }: HotelImportScreenProps) {
  const back = useBackTo("/hotels-admin");
  const access = useImportKinds();
  const form = useHotelImportForm(access.kinds);
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={importTitle(form.kind)}
          subtitle="Many at once, from a spreadsheet saved as CSV. You check it before anything is saved."
          // The full menu lists the hotels above this page, so only narrower windows need the way back.
          onBack={isListed ? undefined : back}
          backLabel="Back to hotels"
        />
      }
    >
      {form.kind === null ? (
        <ImportUnavailable access={access} />
      ) : (
        <Stack gap={6}>
          <Stepper
            orientation="inline"
            steps={IMPORT_STEPS}
            current={importStep({
              hasFile: form.content.trim() !== "",
              result: form.result,
              isStale: form.isStale,
            })}
          />
          <ImportSteps form={form} kinds={access.kinds} kind={form.kind} />
        </Stack>
      )}
    </Screen>
  );
}
