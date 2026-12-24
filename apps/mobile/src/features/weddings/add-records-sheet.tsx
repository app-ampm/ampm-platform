import { useAddWeddingRecords } from "@ampm/api-client";
import type {
  WeddingClientRecords,
  WeddingProjectLinkChoice,
  WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Callout, Sheet, Stack, Text } from "@ampm/ui";

import { RecordChecklist, recordGroups, type RecordGroup } from "./client-records";
import { useSheetChange } from "./use-sheet-change";
import { useTicked } from "./use-ticked";

/** As many of each kind as one request takes. */
const MOST = 500;

export interface AddRecordsSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** What the client has that is on no wedding yet. */
  readonly records: WeddingClientRecords;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** Those chosen, by kind, as the wedding is sent them. */
function choiceOf(groups: readonly RecordGroup[], chosen: ReadonlySet<string>) {
  const choice: WeddingProjectLinkChoice = {
    savedHotelIds: [],
    enquiryIds: [],
    serviceAgreementIds: [],
  };
  for (const { key, records } of groups) {
    choice[key] = records.flatMap(({ id }) => (chosen.has(id) ? [id] : []));
  }
  return choice;
}

/** An offer the client was sent already is put to the family as it joins, so it is said before it happens. */
function OfferNote({ records, chosen }: Pick<AddRecordsSheetProps, "records"> & ChosenProps) {
  const isWithClient = records.enquiries.some(
    ({ id, status }) => status === "client_decision" && chosen.has(id),
  );
  if (!isWithClient) return null;
  return (
    <Callout kind="info" title="The hotel’s offer is with them" testID="records-offer-note">
      From now on the family approves it here, like the rest of the wedding.
    </Callout>
  );
}

interface ChosenProps {
  readonly chosen: ReadonlySet<string>;
}

/**
 * Put on a wedding what its client has with AMPM on no wedding yet (D-347): what was left out when the wedding
 * was made, or came in while they had two. One alone needs no ticking.
 *
 *   <AddRecordsSheet wedding={wedding} records={records.data} open={isAdding} onClose={close} />
 */
export function AddRecordsSheet({ wedding, records, open, onClose }: AddRecordsSheetProps) {
  const groups = recordGroups(records);
  const all = groups.flatMap((group) => group.records);
  const { isAlone, chosen, ticked, tick } = useTicked(all, open, MOST);
  const chosenIds = new Set(chosen.map(({ id }) => id));
  const add = useAddWeddingRecords(wedding.id);
  const change = useSheetChange(onClose);
  const submit = (): void =>
    change(add, choiceOf(groups, chosenIds), () => ({
      title: chosen.length === 1 ? "It’s on this wedding now" : "They’re on this wedding now",
      tone: "success",
    }));
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add to this wedding"
      footer={
        <Button
          fullWidth
          icon="plus"
          disabled={chosen.length === 0}
          loading={add.isPending}
          onPress={submit}
          testID="records-add"
        >
          {chosen.length === 0 ? "Tick one first" : `Add ${chosen.length === 1 ? "it" : "them"}`}
        </Button>
      }
      testID="records-sheet"
    >
      <Stack gap={4}>
        <Text>{`${wedding.account.name} has this with us, and it isn’t on a wedding yet.`}</Text>
        {groups.map((group) => (
          <RecordChecklist
            key={group.key}
            group={group}
            isTaken={(id) => chosenIds.has(id) || ticked.has(id)}
            onTake={tick}
            alwaysId={isAlone ? all[0]?.id : null}
          />
        ))}
        <OfferNote records={records} chosen={chosenIds} />
      </Stack>
    </Sheet>
  );
}
