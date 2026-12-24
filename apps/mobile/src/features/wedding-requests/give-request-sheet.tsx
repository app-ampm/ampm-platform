import { useState } from "react";

import { useGiveRequest, useRequestPeople } from "@ampm/api-client";
import type { ClientRequestPeople, StaffClientRequestDetail } from "@ampm/core";
import { Button, QueryErrorState, Select, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** From here the names are searched rather than read through. */
const SEARCH_FROM = 8;

interface GiveProps {
  readonly request: StaffClientRequestDetail;
  readonly onClose: () => void;
}

type People = ClientRequestPeople["items"];

/** The choice and its button together: both are gone with the sheet, so each opening starts empty. */
function Choice({ request, people, onClose }: GiveProps & { readonly people: People }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isTried, setIsTried] = useState(false);
  const give = useGiveRequest(request.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    const chosen = people.find(({ id }) => id === userId);
    if (!chosen) return setIsTried(true);
    if (give.isPending) return;
    change(give, chosen.id, () => ({ title: `${chosen.name} has it now`, tone: "success" }));
  };
  return (
    <Stack gap={4}>
      <Text>They look after it from then on, and we tell them. Leave them a note if it helps.</Text>
      <Select
        label="Who"
        required
        value={userId}
        options={people.map(({ id, name, isOnTeam }) => ({
          value: id,
          label: name,
          description: isOnTeam ? "On this wedding" : "Not on this wedding’s team",
        }))}
        onChange={setUserId}
        placeholder="Choose someone"
        searchable={people.length >= SEARCH_FROM}
        errorText={isTried && userId === null ? "Choose who it is" : undefined}
        testID="request-give-who"
      />
      <Button fullWidth loading={give.isPending} onPress={submit} testID="request-give-submit">
        Give it to them
      </Button>
    </Stack>
  );
}

function GiveBody(props: GiveProps) {
  const people = useRequestPeople(props.request.id);
  if (people.isError) {
    return <QueryErrorState error={people.error} onRetry={() => void people.refetch()} />;
  }
  if (people.isPending) return <Skeleton className="h-13 w-full" />;
  if (people.data.items.length === 0) {
    return <Text>Nobody else can answer this one. Add someone to the wedding’s team first.</Text>;
  }
  return <Choice {...props} people={people.data.items} />;
}

/**
 * Give a family's request to somebody else who can answer it (D-321). One nobody had is being checked from then.
 *
 *   <GiveRequestSheet request={request} open={isGiving} onClose={close} />
 */
export function GiveRequestSheet({ open, ...props }: GiveProps & { readonly open: boolean }) {
  return (
    <Sheet
      open={open}
      onClose={props.onClose}
      title="Give it to someone"
      testID="request-give-sheet"
    >
      {open ? <GiveBody {...props} /> : null}
    </Sheet>
  );
}
