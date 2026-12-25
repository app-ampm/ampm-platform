import { useState } from "react";

import { Button, QueryErrorState, Select, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** From here the names are searched rather than read through. */
const SEARCH_FROM = 8;

/** Somebody it can be given to. */
interface Hand {
  readonly id: string;
  readonly name: string;
  readonly isOnTeam: boolean;
}

/** Who it can be given to, as their hook reads it. */
interface HandsQuery {
  readonly data: { readonly items: readonly Hand[] } | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

interface GiveBodyProps {
  readonly people: HandsQuery;
  /** Gives it, by the person's id. */
  readonly give: {
    readonly mutateAsync: (userId: string) => Promise<unknown>;
    readonly isPending: boolean;
  };
  /** What happens once it is theirs. */
  readonly words: string;
  /** What to do when there is nobody to choose. */
  readonly nobody: string;
  readonly onClose: () => void;
  readonly testID: string;
}

type ChoiceProps = Pick<GiveBodyProps, "give" | "words" | "onClose" | "testID"> & {
  readonly people: readonly Hand[];
};

/** The choice and its button together: both are gone with the sheet, so each opening starts empty. */
function Choice({ people, give, words, onClose, testID }: ChoiceProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isTried, setIsTried] = useState(false);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    const chosen = people.find(({ id }) => id === userId);
    if (!chosen) return setIsTried(true);
    if (give.isPending) return;
    change(give, chosen.id, () => ({ title: `${chosen.name} has it now`, tone: "success" }));
  };
  return (
    <Stack gap={4}>
      <Text>{words}</Text>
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
        testID={`${testID}-who`}
      />
      <Button fullWidth loading={give.isPending} onPress={submit} testID={`${testID}-submit`}>
        Give it to them
      </Button>
    </Stack>
  );
}

function GiveBody({ people, nobody, ...choice }: GiveBodyProps) {
  if (people.isError) {
    return <QueryErrorState error={people.error} onRetry={() => void people.refetch()} />;
  }
  if (!people.data) return <Skeleton className="h-13 w-full" />;
  if (people.data.items.length === 0) return <Text>{nobody}</Text>;
  return <Choice {...choice} people={people.data.items} />;
}

export interface GiveSheetProps extends GiveBodyProps {
  readonly open: boolean;
}

/**
 * Give a piece of a wedding's work to somebody else who can do it: a family's request (D-321), a guest who needs help
 * (D-370). The caller asks for `people` only while the sheet is open.
 *
 *   <GiveSheet open={isGiving} onClose={close} people={people} give={give} words="…" nobody="…" testID="help-give" />
 */
export function GiveSheet({ open, ...props }: GiveSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={props.onClose}
      title="Give it to someone"
      testID={`${props.testID}-sheet`}
    >
      {open ? <GiveBody {...props} /> : null}
    </Sheet>
  );
}
