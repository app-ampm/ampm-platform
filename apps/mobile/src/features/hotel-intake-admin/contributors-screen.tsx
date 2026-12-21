import { useState, type ReactNode } from "react";

import { useHotelIntakeContributors } from "@ampm/api-client";
import { HOTEL_INTAKE_SEARCH_MIN, type HotelIntakeContributor } from "@ampm/core";
import {
  EmptyState,
  Input,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useDebouncedValue,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AdminSectionNav } from "../admin/admin-section-nav";
import { ContributorCorrectSheet } from "./contributor-correct-sheet";
import { ContributorDetailSheet } from "./contributor-detail-sheet";
import { ContributorMaskConfirm } from "./contributor-mask-confirm";
import { ContributorsTable } from "./contributors-table";

/** Which sheet is open for the chosen contributor: one at a time, never a sheet over a sheet. */
type Step = "detail" | "correct" | "mask";

function ContributorsLoading() {
  return (
    <Stack gap={2} testID="contributors-loading">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </Stack>
  );
}

interface ResultsProps {
  readonly search: string;
  readonly onOpen: (contributor: HotelIntakeContributor) => void;
}

function ContributorResults({ search, onOpen }: ResultsProps) {
  const goToSignIn = useGoToSignIn();
  const found = useHotelIntakeContributors(search);
  if (search.length < HOTEL_INTAKE_SEARCH_MIN) {
    return (
      <EmptyState
        icon="search"
        title="Find a contributor"
        description="Type at least two letters of a name, or four digits of a mobile, to see who filled in a hotel's form."
      />
    );
  }
  if (found.isPending) return <ContributorsLoading />;
  if (found.isError) {
    return (
      <QueryErrorState
        error={found.error}
        onRetry={() => void found.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to find contributors",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (found.data.items.length === 0) {
    return (
      <EmptyState
        reason="noMatch"
        title="No one matches"
        description="Check the spelling, or search by the mobile's last digits."
      />
    );
  }
  return <ContributorsTable rows={found.data.items} onOpen={onOpen} />;
}

/** The chosen contributor and the sheet open for them; a correction or mask comes back to the record. */
function useContributorSteps() {
  const [selected, setSelected] = useState<HotelIntakeContributor | null>(null);
  const [step, setStep] = useState<Step>("detail");
  const open = (contributor: HotelIntakeContributor): void => {
    setSelected(contributor);
    setStep("detail");
  };
  const back = (updated?: HotelIntakeContributor): void => {
    if (updated) setSelected(updated);
    setStep("detail");
  };
  const at = (wanted: Step) => (step === wanted ? selected : null);
  return { open, back, at, go: setStep, close: () => setSelected(null) };
}

/** The chosen contributor's sheets, one open at a time. */
function ContributorSheets({ steps }: { readonly steps: ReturnType<typeof useContributorSteps> }) {
  return (
    <>
      <ContributorDetailSheet
        contributor={steps.at("detail")}
        onClose={steps.close}
        onCorrect={() => steps.go("correct")}
        onMask={() => steps.go("mask")}
      />
      <ContributorCorrectSheet
        contributor={steps.at("correct")}
        onClose={() => steps.back()}
        onDone={steps.back}
      />
      <ContributorMaskConfirm
        contributor={steps.at("mask")}
        onClose={() => steps.back()}
        onDone={steps.back}
      />
    </>
  );
}

export interface ContributorsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The Super Admin's contributor tool (Slice 14d, D-201): find the people who filled in a hotel's form by
 * name or mobile, then export everything held about one, correct their details, or mask them. The server
 * is the gate (`admin.hotel_form_contributors`); another role sees the refusal.
 *
 *   <ContributorsScreen tabBar={<AppTabBar />} />
 */
export function ContributorsScreen({ tabBar }: ContributorsScreenProps) {
  const [typed, setTyped] = useState("");
  const search = useDebouncedValue(typed.trim());
  const steps = useContributorSteps();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Admin console"
          title="Hotel contributors"
          actions={<AdminSectionNav current="hotel-contributors" />}
        />
      }
    >
      <Stack gap={4}>
        <Input
          label="Name or mobile"
          leadingIcon="search"
          value={typed}
          onChangeText={setTyped}
          autoCorrect={false}
          testID="contributors-search"
        />
        <ContributorResults search={search} onOpen={steps.open} />
      </Stack>
      <ContributorSheets steps={steps} />
    </Screen>
  );
}
