import { useState } from "react";

import { useMe } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import {
  Callout,
  EmptyState,
  Screen,
  ScreenHeader,
  SectionError,
  Skeleton,
  Stack,
  Stepper,
  useLayoutAt,
} from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { PageColumns } from "@/components/page-columns";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { ImportAddedPanel, ImportAddPanel } from "./guest-import-add-panel";
import { ImportColumnsPanel } from "./guest-import-columns-panel";
import { ImportEveryonePanel } from "./guest-import-everyone-panel";
import { ImportFilePanel } from "./guest-import-file-panel";
import { ImportFixPanels } from "./guest-import-fix-panels";
import { ImportLookPanel } from "./guest-import-look-panel";
import { hasNext, ImportNextButton, ImportNextCard } from "./guest-import-next";
import { fileWords, IMPORT_STEPS, stepNumber } from "./guest-import.format";
import { GuestWeddingPick } from "./guest-wedding-pick";
import { GuestsUnreadState } from "./guests-gate";
import { GUESTS_OFF, guestsHref } from "./guests.format";
import {
  isOpen,
  useGuestImportForm,
  type GuestImportForm,
  type OpenImportForm,
} from "./use-guest-import-form";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "./use-guest-weddings";

const TITLE = "Import guests";
const BACK = "Back to the guests";
const SIGN_IN = "Sign in to import guests";

const NOT_FOR_THIS_ROLE = {
  icon: "lock",
  title: "Not available for your role",
  description: "The RSVP team, the Project Manager and the Super Admin keep the guest list.",
} as const;

const NO_WEDDINGS = {
  icon: "heart",
  title: "No wedding to add guests to",
  description: "You are not on a wedding that is under way.",
} as const;

/** Why what they would add could not be counted: a file that is gone is chosen again, the rest is tried again. */
function CheckTrouble({ form }: { readonly form: GuestImportForm }) {
  const { error, isError, refetch } = form.check;
  if (!isError) return null;
  const isGone = isAppError(error) && ["conflict", "not_found"].includes(error.code);
  if (!isGone) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  return (
    <Callout
      kind="warning"
      title="Choose the file again"
      action={{ label: "Choose it again", onPress: form.startAgain }}
      testID="guest-import-gone"
    >
      {error.message}
    </Callout>
  );
}

interface StepProps {
  readonly form: OpenImportForm;
  readonly wedding: string | undefined;
}

/** What the step that stands open asks, once there is a file. */
function OpenStep({ form, wedding }: StepProps) {
  const { step, check, checked } = form;
  if (step === "match") return <ImportColumnsPanel form={form} />;
  if (check.isError) return null;
  if (step === "fix" && check.data) return <ImportFixPanels form={form} check={check.data} />;
  // The numbers to agree to are those of the plan as it stands, never the ones before it.
  if (step === "add" && checked) {
    return <ImportAddPanel form={form} check={checked} wedding={wedding} />;
  }
  return <Skeleton className="h-64 w-full" testID="guest-import-counting" />;
}

/** What stands beside it: what is said of everybody at once, and what comes next. */
function StepSide({ form }: Pick<StepProps, "form">) {
  const isMatching = form.step === "match";
  return (
    <>
      {isMatching ? <ImportEveryonePanel form={form} /> : null}
      <ImportNextCard form={form} />
      {isMatching ? <ImportLookPanel form={form} /> : null}
    </>
  );
}

interface ImportPageProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string;
  readonly onWedding: (projectId: string | null) => void;
}

/** The way back: a step at a time, then to the guests. */
function useImportBack(form: GuestImportForm, projectId: string) {
  const leave = useBackTo(guestsHref(projectId));
  const isFirst = form.step === "file" || form.result !== null;
  return isFirst
    ? { onBack: leave, backLabel: BACK }
    : { onBack: form.previous, backLabel: "Back a step" };
}

interface ImportBodyProps extends ImportPageProps {
  readonly form: GuestImportForm;
}

/** What the open step holds, or what came of it. */
function ImportBody({ form, weddings, projectId, onWedding }: ImportBodyProps) {
  const { step, result } = form;
  if (result) return <ImportAddedPanel form={form} result={result} projectId={projectId} />;
  if (step !== "file" && isOpen(form)) {
    return (
      <>
        <CheckTrouble form={form} />
        <PageColumns
          look="close"
          ratio={2}
          main={<OpenStep form={form} wedding={weddings.nameOf(projectId)} />}
          side={<StepSide form={form} />}
        />
      </>
    );
  }
  return (
    <PageColumns
      look="close"
      ratio={2}
      main={
        <Stack gap={6}>
          <GuestWeddingPick
            weddings={weddings}
            value={projectId}
            onChange={onWedding}
            isOneOnly
            className="md:w-80"
          />
          <ImportFilePanel form={form} />
        </Stack>
      }
      side={<ImportNextCard form={form} />}
    />
  );
}

/** One wedding's import, from the file to the list. */
function ImportPage(props: ImportPageProps) {
  const { weddings, projectId } = props;
  const isDesk = useLayoutAt("lg");
  const isPhone = !useLayoutAt("md");
  const form = useGuestImportForm(projectId);
  const { step, opened, result } = form;
  const page = useUnsavedPage(opened !== null && result === null);
  const file = opened ? fileWords(opened.picked.name, opened.file) : undefined;
  // At a desk it is in the card beside the step.
  const next = hasNext(form) && !isDesk ? <ImportNextButton form={form} /> : undefined;
  return (
    // Each step opens at its top, however far down the one before it was read.
    <Screen
      key={result ? "added" : step}
      width="wide"
      header={
        <ScreenHeader
          title={TITLE}
          subtitle={[weddings.nameOf(projectId), file].filter(Boolean).join(". ") || undefined}
          {...useImportBack(form, projectId)}
          actions={isPhone ? undefined : next}
        />
      }
      footer={isPhone ? next : undefined}
    >
      <Stack gap={9}>
        <Stepper
          orientation="rules"
          hasLabels={!isPhone}
          steps={IMPORT_STEPS}
          current={result ? IMPORT_STEPS.length : stepNumber(step)}
        />
        <ImportBody {...props} form={form} />
      </Stack>
      <UnsavedSheet {...page} />
    </Screen>
  );
}

/** The wedding the guests are for: the one the address names, else the soonest. */
function ImportForWedding({ weddingId }: GuestImportScreenProps) {
  const weddings = useGuestWeddings();
  const back = useBackTo("/guests");
  const [chosen, setChosen] = useState<string | null>(weddingId ?? null);
  const projectId = chosen ?? weddings.items[0]?.id;
  // A file belongs to the wedding it was chosen for, so another wedding starts again.
  if (projectId) {
    return <ImportPage key={projectId} {...{ weddings, projectId }} onWedding={setChosen} />;
  }
  return (
    <Screen width="wide" header={<ScreenHeader title={TITLE} onBack={back} backLabel={BACK} />}>
      {weddings.isPending ? (
        <Skeleton className="h-64 w-full" testID="guest-import-loading" />
      ) : weddings.unread ? (
        <GuestsUnreadState unread={weddings.unread} signIn={SIGN_IN} />
      ) : (
        <EmptyState {...NO_WEDDINGS} testID="guest-import-no-wedding" />
      )}
    </Screen>
  );
}

export interface GuestImportScreenProps {
  /** The wedding the address names; the soonest when left out. */
  readonly weddingId?: string | undefined;
}

/**
 * TW-58, guests from a family's own Excel file or CSV (AGuestImport, D-360): choose the file, say what its columns
 * are, put right what does not read, then add them. Only the last press writes to the list, and nobody in the file is
 * ever merged with a guest AMPM has. The team does this; a family sends its file under Files.
 *
 *   <GuestImportScreen weddingId={wedding} />
 */
export function GuestImportScreen({ weddingId }: GuestImportScreenProps) {
  const isMeKnown = useMe().data !== undefined;
  const { isOff, canCreate } = useGuestPermissions();
  const closed = isOff ? GUESTS_OFF : NOT_FOR_THIS_ROLE;
  return (
    <FormGate
      title={TITLE}
      signInTitle={SIGN_IN}
      home="/guests"
      closed={isMeKnown && !canCreate ? closed : undefined}
    >
      <ImportForWedding weddingId={weddingId} />
    </FormGate>
  );
}
