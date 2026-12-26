import { useState } from "react";

import { useTakeBackClosingLeave } from "@ampm/api-client";
import { NEVER_LEFT_OUT, type ClosingItem, type ClosingKey, type ClosingList } from "@ampm/core";
import { Text } from "@ampm/ui";
import { useRouter } from "expo-router";

import { Panel } from "@/components/panel";
import type { Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AnswerLeaveSheet, type LeaveAnswer } from "./answer-leave-sheet";
import { AskLeaveSheet } from "./ask-leave-sheet";
import { isTicked, placeOf } from "./closing-items";
import { ClosingRow } from "./closing-row";
import type { ListPermissions } from "./use-closing-permissions";

export interface ClosingListPanelProps {
  readonly projectId: string;
  readonly title: string;
  readonly list: ClosingList;
  readonly may: ListPermissions;
}

/** Which sheet is open, about which item. */
interface Sheets {
  readonly ask: (item: ClosingItem) => void;
  readonly answer: (answer: LeaveAnswer) => void;
}

/** What can be done about an item besides ticking it: the way to where it is settled, and leave to close without it. */
function useDoors({ projectId, may }: Pick<ClosingListPanelProps, "projectId" | "may">) {
  const router = useRouter();
  const takeBack = useTakeBackClosingLeave(projectId);
  const change = useSheetChange(() => undefined);
  return (item: ClosingItem, { ask, answer }: Sheets): readonly Door[] => {
    const { key, exception } = item;
    const place = placeOf(key);
    const canSettle = may.canSettle(key);
    const standing = exception?.status ?? null;
    const isAsked = standing === "asked";
    const canAnswer = may.canAnswer && isAsked;
    const canAsk =
      canSettle && key !== NEVER_LEFT_OUT && !isTicked(item) && !isAsked && standing !== "allowed";
    const canTakeBack = isAsked ? canSettle : standing === "allowed" && may.canAnswer;
    const back = (): void => change(takeBack, { key }, () => null);
    return [
      {
        ...{ key: "yes", label: "It can stay open" },
        onPress: canAnswer ? () => answer({ item, isAllowed: true }) : undefined,
      },
      {
        ...{ key: "no", label: "It has to be settled" },
        onPress: canAnswer ? () => answer({ item, isAllowed: false }) : undefined,
      },
      {
        ...{ key: "place", label: place?.label ?? "" },
        onPress: place ? () => router.push(place.hrefOf(projectId)) : undefined,
      },
      {
        ...{ key: "ask", label: "Ask to leave it open" },
        onPress: canAsk ? () => ask(item) : undefined,
      },
      {
        ...{ key: "back", label: isAsked ? "Don’t ask after all" : "Take that back" },
        isBusy: takeBack.isPending,
        onPress: canTakeBack ? back : undefined,
      },
    ];
  };
}

/**
 * What has to be settled before a wedding is closed (Admin-Closing, TW-45, D-427): the reader's own items, each with what is
 * still open of it, and how many of all of them are settled.
 *
 *   <ClosingListPanel projectId={wedding.id} title="Before you can close" list={list} may={may.list} />
 */
export function ClosingListPanel({ projectId, title, list, may }: ClosingListPanelProps) {
  const [openKey, setOpenKey] = useState<ClosingKey | null>(null);
  const [asked, setAsked] = useState<ClosingItem | null>(null);
  const [answered, setAnswered] = useState<LeaveAnswer | null>(null);
  const doorsOf = useDoors({ projectId, may });
  const { items, settled, total } = list;
  return (
    <Panel
      title={title}
      trailing={
        <Text weight="bold" tone="muted" testID="closing-count">{`${settled} of ${total}`}</Text>
      }
      testID="closing-list"
    >
      {items.map((item) => (
        <ClosingRow
          key={item.key}
          {...{ projectId, item }}
          canSettle={may.canSettle(item.key)}
          doors={doorsOf(item, { ask: setAsked, answer: setAnswered })}
          isOpen={openKey === item.key}
          onToggle={() => setOpenKey(openKey === item.key ? null : item.key)}
        />
      ))}
      <AskLeaveSheet projectId={projectId} item={asked} onClose={() => setAsked(null)} />
      <AnswerLeaveSheet {...{ projectId }} answer={answered} onClose={() => setAnswered(null)} />
    </Panel>
  );
}
