import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";

import { useMe, useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import {
  Columns,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { FormSaveBar } from "@/components/form-save-bar";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { useWeddingForm } from "./use-wedding-form";
import { useWeddingPermissions } from "./use-wedding-permissions";
import { WeddingFormFields } from "./wedding-form-fields";
import { WEDDING_NOT_FOUND, weddingHref, WEDDINGS_OFF } from "./weddings.format";

const NOT_FOR_THIS_ROLE = {
  icon: "lock",
  title: "Not available for your role",
  description: "The Super Admin, Sales and Project Managers make weddings.",
} as const;

interface FormHeaderProps {
  readonly wedding: WeddingProjectStaffView | null;
  readonly onBack: () => void;
}

function savedLine(isNew: boolean, isChanged: boolean): string | null {
  if (isChanged) return "Not saved yet";
  return isNew ? null : "Nothing changed yet";
}

function FormHeader({ wedding, onBack }: FormHeaderProps) {
  if (wedding) {
    return (
      <ScreenHeader
        title={`Edit ${wedding.name}`}
        subtitle={`Code ${wedding.code}`}
        onBack={onBack}
        backLabel="Back to the wedding"
      />
    );
  }
  return (
    <ScreenHeader
      title="A new wedding"
      subtitle="The client, the name, the dates and who runs it. The rest can wait."
      onBack={onBack}
      backLabel="Back to weddings"
    />
  );
}

/** A wedding being made (`null`) or changed: its cards, and the one button at the foot. */
function WeddingFormPage({
  wedding,
  clientId = null,
}: Pick<FormHeaderProps, "wedding"> & { readonly clientId?: string | null }) {
  const router = useRouter();
  const isNew = wedding === null;
  const back = useBackTo(wedding ? weddingHref(wedding.id) : "/weddings");
  const { canEditNotes } = useWeddingPermissions();
  const form = useWeddingForm(wedding, clientId);
  const page = useUnsavedPage(form.isChanged);
  const onSave = (): void =>
    form.save((projectId) =>
      page.moveOn(() => (isNew ? router.replace(weddingHref(projectId)) : back())),
    );
  const hasNotes = wedding?.internalNotes !== undefined && canEditNotes(wedding);
  return (
    <Screen
      width="wide"
      header={<FormHeader wedding={wedding} onBack={back} />}
      footer={
        <FormSaveBar
          label={isNew ? "Create the wedding" : "Save"}
          status={savedLine(isNew, form.isChanged)}
          isSaving={form.isSaving}
          onSave={onSave}
          testID="wedding-save"
        />
      }
    >
      <WeddingFormFields form={form} isNew={isNew} hasNotes={hasNotes} />
      <UnsavedSheet {...page} />
    </Screen>
  );
}

function FormLoading() {
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="wedding-form-loading">
      <Stack key="wedding" gap={4.5}>
        <Skeleton className="h-80 w-full rounded-3xl" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </Stack>
      <Skeleton key="handling" className="h-48 w-full rounded-3xl" />
    </Columns>
  );
}

/** The edit page while there is no form to show: loading, a failure, or a wedding that stays as it is. */
function EditFrame({
  projectId,
  children,
}: {
  readonly projectId: string;
  readonly children: ReactNode;
}) {
  const back = useBackTo(weddingHref(projectId));
  return (
    <Screen
      width="wide"
      header={<ScreenHeader title="Edit wedding" onBack={back} backLabel="Back to the wedding" />}
    >
      {children}
    </Screen>
  );
}

/** Why a wedding opens no form: it is finished, or it is not this person's to change. */
function StaysAsItIs({ isFinished }: { readonly isFinished: boolean }) {
  return (
    <EmptyState
      icon="lock"
      title={isFinished ? "This wedding is finished" : "Not available for your role"}
      description={
        isFinished
          ? "Its record stays as it was."
          : "The Super Admin and this wedding’s Project Manager change it."
      }
      testID="wedding-not-editable"
    />
  );
}

/** The form once the wedding has been read; what is typed then outlives any later read of it. */
function EditWedding({ projectId }: { readonly projectId: string }) {
  const { data, error, isError, refetch } = useWedding(projectId);
  const { canEdit } = useWeddingPermissions();
  const isMeKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  if (data && isMeKnown && data.status !== "closed" && canEdit(data)) {
    return <WeddingFormPage wedding={data} />;
  }
  return (
    <EditFrame projectId={projectId}>
      {data && isMeKnown ? (
        <StaysAsItIs isFinished={data.status === "closed"} />
      ) : isError ? (
        <QueryErrorState
          error={error}
          onRetry={() => void refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to change this wedding" }}
          notFound={WEDDING_NOT_FOUND}
        />
      ) : (
        <FormLoading />
      )}
    </EditFrame>
  );
}

/** Keeps the form from someone who may not make a wedding; the server decides again on save. */
function CreateGate({ home, children }: { readonly home: Href; readonly children: ReactNode }) {
  const isMeKnown = useMe().data !== undefined;
  const { isOff, canCreate } = useWeddingPermissions();
  const closed = isOff ? WEDDINGS_OFF : NOT_FOR_THIS_ROLE;
  return (
    <FormGate
      title="A new wedding"
      signInTitle="Sign in to make a wedding"
      home={home}
      closed={isMeKnown && !canCreate ? closed : undefined}
    >
      {children}
    </FormGate>
  );
}

export interface WeddingFormScreenProps {
  /** The wedding to change; left out to make one. */
  readonly projectId?: string | undefined;
  /** The client a new one is for, when it is opened from their page. */
  readonly clientId?: string | undefined;
}

/**
 * Makes a wedding (TW-31, Admin-NewWedding), or changes one, on a page of its own. A new one needs only
 * the client, a name, the dates and who runs it, and takes the client's enquiries, saved hotels and
 * agreements along. Leaving asks first while anything is not saved.
 *
 *   <WeddingFormScreen />                       // a new wedding
 *   <WeddingFormScreen clientId={accountId} />  // a new one for this client
 *   <WeddingFormScreen projectId={projectId} /> // one already made
 */
export function WeddingFormScreen({ projectId, clientId }: WeddingFormScreenProps) {
  if (projectId !== undefined) return <EditWedding projectId={projectId} />;
  return (
    <CreateGate home="/weddings">
      <WeddingFormPage wedding={null} clientId={clientId ?? null} />
    </CreateGate>
  );
}
