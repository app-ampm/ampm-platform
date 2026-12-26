import { useMarkCheck, useRemoveCheck, useTakeBackException } from "@ampm/api-client";
import { isExcepted, type ReadinessCheck } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface CheckMovesOf {
  readonly projectId: string;
  readonly check: ReadinessCheck;
  readonly canMark: boolean;
  /** Theirs who write the list: they say what applies, and take one away. */
  readonly canWrite: boolean;
  /** The Super Admin's: they alone let go of a required check, and end what they allowed. */
  readonly canLetGo: boolean;
}

export interface CheckMove {
  readonly key: string;
  readonly label: string;
  readonly onPress: (() => void) | undefined;
}

const saidAs = (title: string) => () => ({ title, tone: "success" }) as const;

/** Which of them are the reader's on this check, as it stands. */
function theirs({ check, canMark, canWrite, canLetGo }: CheckMovesOf) {
  const { status, isRequired, exception } = check;
  const isAllowed = isExcepted(exception, new Date());
  const isOpen = status === "pending" || status === "blocked";
  return {
    isAllowed,
    reopen: status === "blocked" ? canMark : status === "not_applicable" && canWrite,
    leaveOut: canWrite && isOpen && !isRequired,
    takeBack: isAllowed ? canLetGo : canMark && exception?.status === "asked",
    remove: canWrite && (canLetGo || !isRequired),
  };
}

/** The writes behind them, each saying how it went. */
function useWrites({ projectId, check: { id: checkId, version } }: CheckMovesOf) {
  const mark = useMarkCheck(projectId);
  const takeBack = useTakeBackException(projectId);
  const remove = useRemoveCheck(projectId);
  const change = useSheetChange(() => undefined);
  return {
    isBusy: mark.isPending || takeBack.isPending || remove.isPending,
    markAs: (status: "pending" | "not_applicable", said: string) => (): void =>
      change(mark, { checkId, mark: { status, version } }, saidAs(said)),
    takeBack: (said: string) => (): void => change(takeBack, checkId, saidAs(said)),
    remove: (said: string) => (): void => change(remove, checkId, saidAs(said)),
  };
}

/**
 * What can be done about a check at once, with no sheet: leave out one that does not apply, open one again, take back
 * what was asked for, take the check away.
 *
 *   useCheckMoves({ projectId, check, canMark, canWrite, canLetGo }).filter(({ onPress }) => onPress);
 */
export function useCheckMoves(props: CheckMovesOf): readonly CheckMove[] {
  const may = theirs(props);
  const { isBusy, markAs, takeBack, remove } = useWrites(props);
  const when = (isTheirs: boolean, act: () => void) => (isTheirs && !isBusy ? act : undefined);
  return [
    {
      key: "reopen",
      label: props.check.status === "blocked" ? "Not stuck any more" : "It applies after all",
      onPress: when(may.reopen, markAs("pending", "It is open again")),
    },
    {
      key: "leave-out",
      label: "It doesn’t apply",
      onPress: when(may.leaveOut, markAs("not_applicable", "It is left out")),
    },
    {
      key: "take-back",
      label: may.isAllowed ? "End the exception" : "Don’t ask any more",
      onPress: when(
        may.takeBack,
        takeBack(may.isAllowed ? "The exception ended" : "It is taken back"),
      ),
    },
    {
      key: "remove",
      label: "Take it off the list",
      onPress: when(may.remove, remove("The check is gone")),
    },
  ];
}
