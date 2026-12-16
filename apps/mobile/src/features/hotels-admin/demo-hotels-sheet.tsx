import { useState } from "react";

import {
  useHotelDemoSet,
  useReplaceHotelDemoSet,
  useStaffDestinations,
  useStaffHotels,
} from "@ampm/api-client";
import { demoSetBreach, isAppError } from "@ampm/core";
import {
  Button,
  Callout,
  Checkbox,
  Input,
  QueryErrorState,
  Sheet,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useResetOnOpen } from "../hotel-info-requests/use-reset-on-open";
import {
  demoCandidates,
  demoCandidatesMatching,
  demoChosenText,
  demoLimitsText,
  type DemoCandidate,
} from "./demo-hotels.format";

/** The sheet's state: the set and its limits, the hotels on offer, the ones chosen, and the save. */
function useDemoHotels(open: boolean, onClose: () => void) {
  const toast = useToast();
  const demoSet = useHotelDemoSet({ enabled: open });
  const hotels = useStaffHotels();
  const destinations = useStaffDestinations({ enabled: open });
  const replace = useReplaceHotelDemoSet();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<readonly string[] | null>(null);
  useResetOnOpen(open, () => {
    setSearch("");
    setPicked(null);
  });
  const stored = demoSet.data?.hotels.map((hotel) => hotel.hotelId) ?? [];
  const chosenIds = picked ?? stored;
  const candidates = demoCandidates(
    demoSet.data?.hotels ?? [],
    hotels.items,
    destinations.data ?? [],
  );
  const chosen = candidates.filter((candidate) => chosenIds.includes(candidate.hotelId));
  const breach = demoSet.data ? demoSetBreach(chosen, demoSet.data.limits) : null;
  const toggle = (hotelId: string, on: boolean): void =>
    setPicked(on ? [...chosenIds, hotelId] : chosenIds.filter((id) => id !== hotelId));
  const save = (): void => {
    replace.mutate(
      { hotelIds: [...chosenIds] },
      {
        onSuccess: () => {
          toast.show({ title: "Demo hotels saved", tone: "success" });
          onClose();
        },
        onError: (error) => {
          const title = isAppError(error) ? error.message : "Could not save the demo hotels";
          toast.show({ title, tone: "danger" });
        },
      },
    );
  };
  return { demoSet, search, setSearch, candidates, chosen, breach, toggle, save, replace, picked };
}

type DemoHotels = ReturnType<typeof useDemoHotels>;

/** A checkbox per hotel on offer, its destination beside its name; read-only without the edit grant. */
function DemoChoices({
  state,
  canEdit,
}: {
  readonly state: DemoHotels;
  readonly canEdit: boolean;
}) {
  const shown = demoCandidatesMatching(state.candidates, state.search);
  return (
    <Stack gap={3}>
      <Input
        label="Find a hotel or destination"
        leadingIcon="search"
        value={state.search}
        onChangeText={state.setSearch}
        testID="demo-hotels-search"
      />
      {shown.map((candidate: DemoCandidate) => (
        <Checkbox
          key={candidate.hotelId}
          label={`${candidate.name} · ${candidate.destinationName}`}
          checked={state.chosen.some((chosen) => chosen.hotelId === candidate.hotelId)}
          disabled={!canEdit}
          onCheckedChange={(on) => state.toggle(candidate.hotelId, on)}
          testID={`demo-hotel-${candidate.hotelId}`}
        />
      ))}
    </Stack>
  );
}

/** The limits, the count chosen (spoken as it changes) and, past the limits, why it cannot be saved. */
function DemoSummary({ state }: { readonly state: DemoHotels }) {
  const limits = state.demoSet.data?.limits;
  if (!limits) return null;
  return (
    <Stack gap={3}>
      <Callout kind="info" title={demoLimitsText(limits)} blur={false}>
        A demo prospect sees only these hotels, at indicative prices. Change the limits in
        Configuration, under Demo hotel limits.
      </Callout>
      <Text variant="label" tone="body" accessibilityLiveRegion="polite" testID="demo-hotels-count">
        {demoChosenText(state.chosen)}
      </Text>
      {state.breach ? (
        <Callout kind="danger" title={state.breach} blur={false} testID="demo-hotels-breach" />
      ) : null}
    </Stack>
  );
}

function DemoHotelsBody({
  state,
  canEdit,
}: {
  readonly state: DemoHotels;
  readonly canEdit: boolean;
}) {
  if (state.demoSet.isPending) return <Skeleton className="h-24 w-full" />;
  if (state.demoSet.isError) {
    return <QueryErrorState error={state.demoSet.error} onRetry={state.demoSet.refetch} />;
  }
  return (
    <Stack gap={4}>
      <DemoSummary state={state} />
      <DemoChoices state={state} canEdit={canEdit} />
    </Stack>
  );
}

export interface DemoHotelsSheetProps {
  readonly open: boolean;
  /** Whether the reader may change the set (`hotels.hotel_profiles_client_fields.update`). */
  readonly canEdit: boolean;
  readonly onClose: () => void;
}

/**
 * "Demo hotels" on the Hotels list (TW-21 "bulk set demo visibility", Q3, D-207): the hotels a demo
 * prospect sees, chosen together within the limits of configuration `demo.catalogue`. It offers the demo
 * set and the hotels the list has loaded; Save replaces the set, and a hotel left unticked leaves the demo.
 * A set past the limits says why and cannot be saved; the server checks it again.
 *
 *   <DemoHotelsSheet open={open} canEdit={canEdit} onClose={() => setOpen(false)} />
 */
export function DemoHotelsSheet({ open, canEdit, onClose }: DemoHotelsSheetProps) {
  const state = useDemoHotels(open, onClose);
  const unchanged = state.picked === null;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Demo hotels"
      size="full"
      testID="demo-hotels"
      footer={
        canEdit ? (
          <Button
            fullWidth
            loading={state.replace.isPending}
            disabled={unchanged || state.breach !== null || !state.demoSet.data}
            onPress={state.save}
            testID="demo-hotels-save"
          >
            Save the demo hotels
          </Button>
        ) : undefined
      }
    >
      <DemoHotelsBody state={state} canEdit={canEdit} />
    </Sheet>
  );
}
