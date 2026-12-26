import { useState } from "react";
import { useRouter } from "expo-router";

import { useMe } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { FormSaveBar } from "@/components/form-save-bar";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { GuestWeddingPick } from "./guest-wedding-pick";
import { GuestsUnreadState } from "./guests-gate";
import { GUESTS_OFF, guestsHref, householdHref } from "./guests.format";
import { NONE } from "./household-form";
import { HouseholdFormFields } from "./household-form-fields";
import { HouseholdFrame, type HouseholdRef } from "./household-frame";
import { RemoveHouseholdPanel } from "./remove-household-panel";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "./use-guest-weddings";
import { useHouseholdForm } from "./use-household-form";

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

const SIGN_IN = "Sign in to add a household";

interface EditPageProps {
  readonly household: Household;
}

/** What is said of a household as a whole, being changed; its people are changed on its page. */
function EditPage({ household }: EditPageProps) {
  const router = useRouter();
  const { projectId, id, name } = household;
  const back = useBackTo(householdHref(projectId, id));
  const { canRemove } = useGuestPermissions();
  const form = useHouseholdForm(projectId, household);
  const page = useUnsavedPage(form.isChanged);
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader title={`Edit ${name}`} onBack={back} backLabel="Back to the household" />
      }
      footer={
        <FormSaveBar
          label="Save"
          status={form.isChanged ? "Not saved yet" : "Nothing changed yet"}
          isSaving={form.isSaving}
          onSave={() => form.save(() => page.moveOn(back))}
          testID="household-save"
        />
      }
    >
      <Stack gap={4.5}>
        <HouseholdFormFields projectId={projectId} form={form} isNew={false} />
        {canRemove ? (
          <RemoveHouseholdPanel
            household={household}
            onRemoved={() => page.moveOn(() => router.replace(guestsHref(projectId)))}
          />
        ) : null}
      </Stack>
      <UnsavedSheet {...page} />
    </Screen>
  );
}

interface NewPageProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string;
  readonly onWedding: (projectId: string | null) => void;
}

/** The new household's state, and what saving, leaving and choosing another wedding do. */
function useNewPage({ projectId, onWedding }: NewPageProps) {
  const router = useRouter();
  const form = useHouseholdForm(projectId, null);
  const page = useUnsavedPage(form.isChanged);
  const save = (): void =>
    form.save((householdId) =>
      page.moveOn(() => router.replace(householdHref(projectId, householdId))),
    );
  const changeWedding = (next: string | null): void => {
    // Another wedding has other functions, and another family.
    form.patch({ functionIds: [], invitedByContactId: NONE });
    onWedding(next);
  };
  return { form, page, save, changeWedding };
}

/** A household being added to one wedding, with its people. */
function NewPage(props: NewPageProps) {
  const { weddings, projectId } = props;
  const back = useBackTo(guestsHref(projectId));
  const { form, page, save, changeWedding } = useNewPage(props);
  const subtitle = weddings.nameOf(projectId) ?? "The people who are invited, and answer, together";
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader
          title="Add a household"
          subtitle={subtitle}
          onBack={back}
          backLabel="Back to the guests"
        />
      }
      footer={
        <FormSaveBar
          label="Add them"
          status={form.isChanged ? "Not saved yet" : null}
          isSaving={form.isSaving}
          onSave={save}
          testID="household-save"
        />
      }
    >
      <Stack gap={4.5}>
        <GuestWeddingPick
          weddings={weddings}
          value={projectId}
          onChange={changeWedding}
          isOneOnly
          className="md:w-80"
        />
        <HouseholdFormFields projectId={projectId} form={form} isNew />
      </Stack>
      <UnsavedSheet {...page} />
    </Screen>
  );
}

/** The wedding a new household is for: the one the address names, else the soonest. */
function NewHousehold({ weddingId }: { readonly weddingId: string | undefined }) {
  const weddings = useGuestWeddings();
  const back = useBackTo("/guests");
  const [chosen, setChosen] = useState<string | null>(weddingId ?? null);
  const projectId = chosen ?? weddings.items[0]?.id;
  if (projectId) return <NewPage {...{ weddings, projectId }} onWedding={setChosen} />;
  return (
    <Screen
      width="wide"
      header={<ScreenHeader title="Add a household" onBack={back} backLabel="Back to the guests" />}
    >
      {weddings.isPending ? (
        <Skeleton className="h-64 w-full rounded-3xl" testID="household-form-loading" />
      ) : weddings.unread ? (
        <GuestsUnreadState unread={weddings.unread} signIn={SIGN_IN} />
      ) : (
        <EmptyState {...NO_WEDDINGS} testID="household-no-wedding" />
      )}
    </Screen>
  );
}

/** The form once the household has been read; what is typed then outlives any later read of it. */
function EditHousehold({ projectId, householdId }: HouseholdRef) {
  const { canEdit } = useGuestPermissions();
  const home = householdHref(projectId, householdId);
  const back = useBackTo(home);
  const frame = { title: "Edit household", home, backLabel: "Back to the household" };
  return (
    <HouseholdFrame projectId={projectId} householdId={householdId} {...frame}>
      {(household) =>
        canEdit ? (
          <EditPage household={household} />
        ) : (
          <Screen
            width="wide"
            header={<ScreenHeader title={frame.title} onBack={back} backLabel={frame.backLabel} />}
          >
            <EmptyState {...NOT_FOR_THIS_ROLE} testID="household-not-editable" />
          </Screen>
        )
      }
    </HouseholdFrame>
  );
}

export interface HouseholdFormScreenProps {
  /** The household to change; left out to add one. */
  readonly household?: HouseholdRef | undefined;
  /** The wedding a new one is for; the soonest when left out. */
  readonly weddingId?: string | undefined;
}

/**
 * Adds a household with its people, or changes one, on a page of its own (TW-51, D-357). A new one needs a side and one
 * person’s first name, and opens its page once it is there. Leaving asks first while anything is not saved.
 *
 *   <HouseholdFormScreen weddingId={wedding} />               // a new household
 *   <HouseholdFormScreen household={{ projectId, householdId }} /> // one on the list
 */
export function HouseholdFormScreen({ household, weddingId }: HouseholdFormScreenProps) {
  const isMeKnown = useMe().data !== undefined;
  const { isOff, canCreate } = useGuestPermissions();
  if (household) return <EditHousehold {...household} />;
  const closed = isOff ? GUESTS_OFF : NOT_FOR_THIS_ROLE;
  return (
    <FormGate
      title="Add a household"
      signInTitle={SIGN_IN}
      home="/guests"
      closed={isMeKnown && !canCreate ? closed : undefined}
    >
      <NewHousehold weddingId={weddingId} />
    </FormGate>
  );
}
