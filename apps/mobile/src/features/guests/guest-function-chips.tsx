import { useEffect, useState } from "react";

import { useInviteGuests } from "@ampm/api-client";
import type { Guest, GuestFunction } from "@ampm/core";
import { FilterChip, Row } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { guestName } from "./guests.format";

export interface GuestFunctionChipsProps {
  readonly projectId: string;
  readonly guest: Guest;
  /** Every function of the wedding. */
  readonly functions: readonly GuestFunction[];
}

type Presses = Readonly<Record<string, boolean>>;
const NO_PRESSES: Presses = {};

/** What a person is asked to, with each press shown at once: the server's answer replaces it, a refusal takes it back. */
function useAskedTo({ projectId, guest }: Omit<GuestFunctionChipsProps, "functions">) {
  const { invitedTo } = guest;
  const [presses, setPresses] = useState(NO_PRESSES);
  useEffect(() => setPresses(NO_PRESSES), [invitedTo]);
  const invite = useInviteGuests(projectId);
  const send = useSheetChange(() => undefined);
  const isAsked = (id: string): boolean =>
    presses[id] ?? invitedTo?.some(({ functionId }) => functionId === id) ?? false;
  const toggle = (id: string): void => {
    const now = !isAsked(id);
    setPresses((before) => ({ ...before, [id]: now }));
    const body = { guestIds: [guest.id], [now ? "invite" : "takeOff"]: [id] };
    const takeBack = (): boolean => {
      setPresses(NO_PRESSES);
      return false;
    };
    send(invite, body, () => null, takeBack);
  };
  return { isAsked, toggle };
}

/**
 * The wedding's functions beside one person (Admin-Household): in its colour for each they are asked to. A press asks
 * them to one, or takes them off it.
 *
 *   <GuestFunctionChips projectId={id} guest={guest} functions={options.functions} />
 */
export function GuestFunctionChips({ projectId, guest, functions }: GuestFunctionChipsProps) {
  const { isAsked, toggle } = useAskedTo({ projectId, guest });
  return (
    <Row gap={1.5} wrap>
      {functions.map(({ id, name, kind }) => (
        <FilterChip
          key={id}
          kind="filter"
          of={functionLook({ key: kind }).colour}
          label={name}
          accessibilityLabel={`${guestName(guest)}, ${name}`}
          selected={isAsked(id)}
          onPress={() => toggle(id)}
          testID={`asks-${guest.id}-${id}`}
        />
      ))}
    </Row>
  );
}
