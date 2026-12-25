import { useEffect, useState } from "react";

import { useChangeRooms } from "@ampm/api-client";
import { roomsKept, type RoomBlock } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { givenBackAfter } from "./room-block-form";
import { roomsWords, stayLine } from "./rooms.format";

const DIGITS = 4;

export interface GiveBackSheetProps {
  readonly projectId: string;
  /** The rooms some of go back; null while the sheet is closed. */
  readonly target: RoomBlock | null;
  readonly onClose: () => void;
}

/** How many go back, and the save of it. What was typed goes when the sheet opens on other rooms. */
function useGiveBack({ projectId, target, onClose }: GiveBackSheetProps) {
  const block = useLast(target);
  const [text, setText] = useState("");
  const [isTried, setTried] = useState(false);
  const isOpen = target !== null;
  useEffect(() => {
    if (!isOpen) return;
    setText("");
    setTried(false);
  }, [isOpen]);
  const update = useChangeRooms(projectId);
  const change = useSheetChange(onClose);
  const roomsGivenBack = block && givenBackAfter(block, text);
  const submit = (): void => {
    setTried(true);
    if (!block || roomsGivenBack === null || update.isPending) return;
    const title = `${roomsWords(Number(text))} given back`;
    change(update, { blockId: block.id, change: { roomsGivenBack } }, () => ({
      title,
      tone: "success",
    }));
  };
  return { block, text, setText, isWrong: isTried && roomsGivenBack === null, update, submit };
}

/**
 * Give rooms nobody will sleep in back to their hotel (TW-55, D-382). It writes down what was agreed: the hotel hears it
 * from whoever rings it.
 *
 *   <GiveBackSheet projectId={wedding.id} target={block} onClose={close} />
 */
export function GiveBackSheet(props: GiveBackSheetProps) {
  const { block, text, setText, isWrong, update, submit } = useGiveBack(props);
  const kept = block ? roomsKept(block) : 0;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="Give rooms back"
      footer={
        <Button
          fullWidth
          loading={update.isPending}
          onPress={submit}
          testID="rooms-give-back-submit"
        >
          They’re given back
        </Button>
      }
      testID="rooms-give-back-sheet"
    >
      <Stack gap={4}>
        <Text>
          {block ? `${block.category.name}, ${stayLine(block)}. ` : ""}
          Tell the hotel first, then write it down here.
        </Text>
        <Input
          label="How many go back"
          required
          keyboardType="number-pad"
          value={text}
          onChangeText={setText}
          maxLength={DIGITS}
          helpText={`${roomsWords(kept)} still held`}
          errorText={isWrong ? `Enter how many, from 1 to ${kept}` : undefined}
          testID="rooms-give-back-count"
        />
      </Stack>
    </Sheet>
  );
}
