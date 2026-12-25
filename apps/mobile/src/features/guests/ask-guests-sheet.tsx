import { useEffect, useState } from "react";

import { useInviteGuests } from "@ampm/api-client";
import type { GuestFunction, GuestInvitesInput } from "@ampm/core";
import { Button, Sheet, Stack, Text, type ToastOptions } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { FunctionPicks } from "./function-picks";
import { guestsWords } from "./guests.format";

/** Asked to the functions ticked, or taken off them. */
export type AskWay = "invite" | "takeOff";

export interface AskGuestsSheetProps {
  readonly projectId: string;
  readonly functions: readonly GuestFunction[];
  /** Null while it is closed. */
  readonly way: AskWay | null;
  /** The guests named, or the filters that leave them. */
  readonly who: Pick<GuestInvitesInput, "guestIds" | "matching">;
  /** How many that is, for the title and the button. */
  readonly count: number;
  readonly onClose: () => void;
  readonly onDone: () => void;
}

const WORDS = {
  invite: {
    title: (guests: string) => `Ask ${guests} to…`,
    button: (guests: string) => `Ask ${guests}`,
    help: "They keep what they are asked to already. Nothing is sent to anybody yet.",
    same: "They were asked to all of it already",
    done: (guests: string, names: string) => `${guests} asked to ${names}`,
  },
  takeOff: {
    title: (guests: string) => `Take ${guests} off…`,
    button: (guests: string) => `Take ${guests} off`,
    help: "What they answered is kept, for if you ask them again.",
    same: "None of them was asked to it",
    done: (guests: string, names: string) => `${guests} taken off ${names}`,
  },
} as const;

/** "Haldi", "Haldi and Sangeet", "Haldi, Sangeet and Wedding". */
const listed = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

function useAsk(props: AskGuestsSheetProps & { readonly shown: AskWay }) {
  const { projectId, functions, way, shown, who, onDone } = props;
  const [picked, setPicked] = useState<readonly string[]>([]);
  useEffect(() => {
    if (way !== null) setPicked([]);
  }, [way]);
  const invite = useInviteGuests(projectId);
  const send = useSheetChange(onDone);
  const names = listed(functions.filter(({ id }) => picked.includes(id)).map(({ name }) => name));
  const said = (changed: number): ToastOptions =>
    changed === 0
      ? { title: WORDS[shown].same, tone: "info" }
      : { title: WORDS[shown].done(guestsWords(changed), names), tone: "success" };
  const submit = (): void => {
    if (picked.length === 0 || invite.isPending) return;
    send(invite, { ...who, [shown]: [...picked] }, ({ changed }) => said(changed));
  };
  return { picked, setPicked, submit, isPending: invite.isPending };
}

/**
 * Asks many guests to some of the wedding's functions at once, or takes them off (AC-23.3): it changes for all of them,
 * or for none.
 *
 *   <AskGuestsSheet projectId={id} functions={functions} way="invite" who={{ guestIds }} count={12} … />
 */
export function AskGuestsSheet(props: AskGuestsSheetProps) {
  const { functions, way, count, onClose } = props;
  // Closing, it keeps the words it had.
  const [shown, setShown] = useState<AskWay>("invite");
  if (way !== null && way !== shown) setShown(way);
  const { picked, setPicked, submit, isPending } = useAsk({ ...props, shown });
  const words = WORDS[shown];
  return (
    <Sheet
      open={way !== null}
      onClose={onClose}
      title={words.title(guestsWords(count))}
      footer={
        <Button
          fullWidth
          disabled={picked.length === 0}
          loading={isPending}
          onPress={submit}
          testID="ask-submit"
        >
          {words.button(guestsWords(count))}
        </Button>
      }
      testID="ask-sheet"
    >
      <Stack gap={4}>
        <FunctionPicks functions={functions} picked={picked} onChange={setPicked} testID="ask" />
        <Text tone="muted">{words.help}</Text>
      </Stack>
    </Sheet>
  );
}
