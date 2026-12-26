import { useState, type ReactNode } from "react";

import { useHotelIntakeContributors, useMe } from "@ampm/api-client";
import { HOTEL_INTAKE_SEARCH_MIN, isAppError, type HotelIntakeContributor } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RowsLoading } from "../admin/rows-loading";
import { SettingsHeader } from "../admin/settings-header";

import { ContributorCorrectSheet } from "./contributor-correct-sheet";
import { ContributorDetailSheet } from "./contributor-detail-sheet";
import { ContributorMaskConfirm } from "./contributor-mask-confirm";
import { ContributorsTable } from "./contributors-table";

/** Which sheet is open for the chosen contributor: one at a time, never a sheet over a sheet. */
type Step = "detail" | "correct" | "mask";

interface ResultsProps {
  readonly search: string;
  readonly onOpen: (contributor: HotelIntakeContributor) => void;
}

function ContributorResults({ search, onOpen }: ResultsProps) {
  const goToSignIn = useGoToSignIn();
  const found = useHotelIntakeContributors(search);
  const me = useMe();
  // Nothing is asked for until two letters are typed: whoever is signed out is told before they type.
  const isSignedOut = isAppError(me.error) && me.error.code === "unauthenticated";
  if (isSignedOut || found.isError) {
    return (
      <QueryErrorState
        error={isSignedOut ? me.error : found.error}
        onRetry={() => void found.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to find people",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (search.length < HOTEL_INTAKE_SEARCH_MIN) {
    return (
      <EmptyState
        icon="search"
        title="Find someone"
        description="Type two letters of a name, or four digits of a mobile, to see who filled in a hotel’s form."
      />
    );
  }
  if (found.isPending) return <RowsLoading testID="contributors-loading" />;
  if (found.data.items.length === 0) {
    return (
      <EmptyState
        reason="noMatch"
        title="Nobody like that"
        description="Check the spelling, or try the last digits of the mobile."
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
 * Hotel contributors (Slice 14d, D-201), for a Super Admin: find who filled in a hotel's form by name or
 * mobile, then download what AMPM holds about them, put their details right, or clear them for good. The
 * server is the gate (`admin.hotel_form_contributors`); another role sees the refusal.
 *
 *   <ContributorsScreen tabBar={<AppTabBar />} />
 */
export function ContributorsScreen({ tabBar }: ContributorsScreenProps) {
  const [search, setSearch] = useState("");
  const steps = useContributorSteps();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Hotel contributors"
          subtitle="The people who filled in a hotel’s form, and what we hold about them"
          search={{
            label: "Name or mobile",
            words: search,
            onSearch: setSearch,
            isWholePage: true,
            testID: "contributors-search",
          }}
        />
      }
    >
      <ContributorResults search={search} onOpen={steps.open} />
      <ContributorSheets steps={steps} />
    </Screen>
  );
}
