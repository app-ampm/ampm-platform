import { useState } from "react";

import { useGiveRoomingList } from "@ampm/api-client";
import type { HotelRoomingList, TakenRoomingList } from "@ampm/core";
import { Button, Input, Row, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  givenListWords,
  listNotes,
  listStanding,
  sizeWords,
  takenWords,
} from "./rooming-lists.format";
import { useTakeList } from "./use-take-list";

const GIVEN_TO_MAX = 120;

export interface HotelListPartProps {
  readonly projectId: string;
  readonly list: HotelRoomingList;
  /** Its hotel is named where the wedding has more than one. */
  readonly isNamed: boolean;
  readonly canTake: boolean;
  readonly onDone: () => void;
}

interface GivenFormProps {
  readonly projectId: string;
  readonly taken: TakenRoomingList;
  readonly onDone: () => void;
}

/** That the hotel has the file somebody took, and who there. */
function GivenForm({ projectId, taken, onDone }: GivenFormProps) {
  const [givenTo, setGivenTo] = useState("");
  const [isMissing, setMissing] = useState(false);
  const give = useGiveRoomingList(projectId);
  const send = useSheetChange(onDone);
  const submit = (): void => {
    const name = givenTo.trim();
    setMissing(name === "");
    if (name === "" || give.isPending) return;
    send(give, { listId: taken.id, givenTo: name }, () => ({
      title: "Written down: the hotel has it",
      tone: "success",
    }));
  };
  return (
    <Stack gap={3} className="border-t border-subtle pt-4" testID="list-taken">
      <Text>{`${takenWords(taken, new Date())} Once the hotel has it, write down who got it.`}</Text>
      <Input
        label="Who has it"
        value={givenTo}
        onChangeText={setGivenTo}
        placeholder="e.g. Reservations, Mr Rao"
        maxLength={GIVEN_TO_MAX}
        errorText={isMissing ? "Say who has it" : undefined}
        testID="list-given-to"
      />
      <Button fullWidth loading={give.isPending} onPress={submit} testID="list-given">
        The hotel has it
      </Button>
    </Stack>
  );
}

/** What is on it, how the hotel's own stands beside it, and what is left off. */
function ListFacts({ list, isNamed }: Pick<HotelListPartProps, "list" | "isNamed">) {
  const { tone, label, detail } = listStanding(list);
  const given = givenListWords(list, new Date());
  return (
    <Stack gap={2}>
      {isNamed ? (
        <Text variant="heading" accessibilityRole="header">
          {list.hotel.name}
        </Text>
      ) : null}
      <Row gap={2.5} wrap>
        <Text weight="semibold" tone="primary">
          {sizeWords(list.now)}
        </Text>
        <StatusMark {...{ tone, label }} />
      </Row>
      {given ? <Text tone="muted">{`Given: ${given}`}</Text> : null}
      {detail ? <Text>{detail}</Text> : null}
      {listNotes(list).map((note) => (
        <Text key={note} className="text-md">
          {note}
        </Text>
      ))}
    </Stack>
  );
}

interface TakeProps {
  readonly projectId: string;
  readonly list: HotelRoomingList;
  /** Another button is the one to press by now. */
  readonly isQuiet: boolean;
}

function TakeButton({ projectId, list, isQuiet }: TakeProps) {
  const { take, isTaking } = useTakeList(projectId);
  if (!CAN_SAVE_FILES) return <Text>To download the list, open AMPM in a browser.</Text>;
  return (
    <Button
      fullWidth
      variant={isQuiet ? "secondary" : "primary"}
      loading={isTaking}
      onPress={() => take(list.hotel.id)}
      testID="list-take"
    >
      {isQuiet ? "Download it again" : "Download for Excel"}
    </Button>
  );
}

/**
 * One hotel's list: what is on it by now, what the hotel has, and for the hospitality team the two steps of giving it:
 * download the file, then write down who got it (D-385).
 *
 *   <HotelListPart {...{ projectId, list, canTake }} isNamed={lists.length > 1} onDone={close} />
 */
export function HotelListPart({ projectId, list, isNamed, canTake, onDone }: HotelListPartProps) {
  const { taken, now } = list;
  const isReady = taken !== null && taken.isCurrent;
  return (
    <Stack gap={4} testID={`list-${list.hotel.id}`}>
      <ListFacts list={list} isNamed={isNamed} />
      {canTake && now.rooms > 0 ? (
        <TakeButton projectId={projectId} list={list} isQuiet={isReady} />
      ) : null}
      {taken && !taken.isCurrent ? (
        <Text testID="list-stale">
          {`${takenWords(taken, new Date())} The rooms have changed since, so download it again.`}
        </Text>
      ) : null}
      {canTake && isReady ? (
        <GivenForm key={taken.id} projectId={projectId} taken={taken} onDone={onDone} />
      ) : null}
    </Stack>
  );
}
