import { useEffect, useRef, type ComponentRef } from "react";
import type { KeyDownEvent, View } from "react-native";

import type { ArrowKeysMember, ArrowKeysProps } from "./use-arrow-keys.types";

export type { ArrowKeysMember, ArrowKeysProps } from "./use-arrow-keys.types";

/** Where each key goes from the one that has the focus. Up and down stay the page's own on a strip of tabs. */
const SIDEWAYS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };
const STEPS: Readonly<Record<ArrowKeysMember, Readonly<Record<string, number>>>> = {
  tab: SIDEWAYS,
  radio: { ...SIDEWAYS, ArrowDown: 1, ArrowUp: -1 },
};

const membersOf = (group: unknown, member: ArrowKeysMember): HTMLElement[] =>
  group instanceof HTMLElement
    ? [...group.querySelectorAll<HTMLElement>(`[role="${member}"]:not([aria-disabled="true"])`)]
    : [];

const isChosen = (one: HTMLElement): boolean =>
  one.getAttribute("aria-checked") === "true" || one.getAttribute("aria-selected") === "true";

/** The Tab key stops at one of them and goes on past the rest. */
function stopAt(members: readonly HTMLElement[], stop: HTMLElement | undefined): void {
  for (const one of members) one.tabIndex = one === stop ? 0 : -1;
}

/** The one a key leads to, round from the last to the first; undefined for a key that is not the group's. */
function nextOf(
  members: readonly HTMLElement[],
  from: number,
  key: string,
  steps: Readonly<Record<string, number>>,
) {
  if (key === "Home") return members[0];
  if (key === "End") return members.at(-1);
  const step = steps[key];
  return step === undefined ? undefined : members.at((from + step) % members.length);
}

/**
 * The web's half of `useArrowKeys` (use-arrow-keys.ts), as the ARIA practices describe a tab list and a radio group: the
 * Tab key stops once, at the one that is chosen or else the first, and the arrows, Home and End go through them. An
 * arrow only moves: Enter or Space chooses, since a choice may open a page or close the sheet it is on.
 */
export function useArrowKeys(member: ArrowKeysMember): ArrowKeysProps {
  const ref = useRef<ComponentRef<typeof View>>(null);
  // After every drawing: what is chosen, and which there are, may be others.
  useEffect(() => {
    const members = membersOf(ref.current, member);
    const reached = members.find((one) => one === document.activeElement);
    stopAt(members, reached ?? members.find(isChosen) ?? members[0]);
  });
  const onKeyDown = (event: KeyDownEvent) => {
    const { key } = event.nativeEvent;
    const members = membersOf(ref.current, member);
    const from = members.findIndex((one) => one === document.activeElement);
    const here = members[from];
    if (!here) return;
    // A tab takes Space itself (space-press.web.ts); react-native-web gives a radio only Enter.
    if (key === " " && member === "radio") {
      event.preventDefault();
      here.click();
      return;
    }
    const next = nextOf(members, from, key, STEPS[member]);
    if (!next) return;
    event.preventDefault();
    stopAt(members, next);
    next.focus();
  };
  return { ref, onKeyDown };
}
