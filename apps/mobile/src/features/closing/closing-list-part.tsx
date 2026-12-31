import { useState } from "react";

import { useClosingList, useTakeBackClosingLeave } from "@ampm/api-client";
import type { ClosingItem, ClosingList } from "@ampm/core";
import { Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import type { Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AnswerLeaveSheet, type LeaveAnswer } from "./answer-leave-sheet";
import { ClosingRow } from "./closing-row";
import type { ListPermissions } from "./use-closing-permissions";

export interface ClosingListPartProps {
  readonly projectId: string;
  readonly may: ListPermissions;
  /** On a closed wedding the list is what was settled, no longer what is to do. */
  readonly isClosed: boolean;
}

/** What can be done about an item somebody asked to leave open: a Super Admin's answer, or taking the question back. */
function useDoors({ projectId, may }: Pick<ClosingListPartProps, "projectId" | "may">) {
  const takeBack = useTakeBackClosingLeave(projectId);
  const change = useSheetChange(() => undefined);
  return (item: ClosingItem, answer: (answer: LeaveAnswer) => void): readonly Door[] => {
    const { key, exception } = item;
    const isAsked = exception?.status === "asked";
    const canAnswer = may.canAnswer && isAsked;
    const canTakeBack = isAsked
      ? may.canSettle(key)
      : exception?.status === "allowed" && may.canAnswer;
    const answering = (isAllowed: boolean) =>
      canAnswer ? () => answer({ item, isAllowed }) : undefined;
    return [
      { key: "yes", label: "It can stay open", onPress: answering(true) },
      { key: "no", label: "It has to be settled", onPress: answering(false) },
      {
        ...{ key: "back", label: isAsked ? "Don’t ask after all" : "Take that back" },
        isBusy: takeBack.isPending,
        onPress: canTakeBack ? () => change(takeBack, { key }, () => null) : undefined,
      },
    ];
  };
}

interface ItemsProps extends Pick<ClosingListPartProps, "projectId" | "may"> {
  readonly title: string;
  readonly list: ClosingList;
}

function Items({ projectId, may, title, list }: ItemsProps) {
  const [answered, setAnswered] = useState<LeaveAnswer | null>(null);
  const doorsOf = useDoors({ projectId, may });
  const { items, settled, total } = list;
  return (
    <Section
      title={title}
      trailing={
        <Text
          tone="muted"
          className="text-md"
          testID="closing-count"
        >{`${settled} of ${total}`}</Text>
      }
      testID="closing-list"
    >
      <RowList>
        {items.map((item) => (
          <ClosingRow
            key={item.key}
            {...{ projectId, item }}
            canSettle={may.canSettle(item.key)}
            doors={doorsOf(item, setAnswered)}
          />
        ))}
      </RowList>
      <AnswerLeaveSheet {...{ projectId }} answer={answered} onClose={() => setAnswered(null)} />
    </Section>
  );
}

/**
 * What has to be settled before a wedding is closed (AClosing, TW-45, D-427): the reader's own items, each with what is
 * still open of it, and how many of all of them are settled.
 *
 *   <ClosingListPart projectId={wedding.id} may={may.list} isClosed={false} />
 */
export function ClosingListPart({ projectId, may, isClosed }: ClosingListPartProps) {
  const title = isClosed ? "Settled before it was closed" : "Before you can close";
  const { data, isError, error, refetch } = useClosingList(projectId);
  if (data) return <Items {...{ projectId, may, title }} list={data} />;
  if (!isError)
    return <Skeleton className="h-96 w-full rounded-md" testID="closing-list-loading" />;
  return <SectionError title={title} error={error} onRetry={() => void refetch()} />;
}
