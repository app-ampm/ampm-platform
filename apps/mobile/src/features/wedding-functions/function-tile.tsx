import { View } from "react-native";

import type { FunctionChecks, WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import { Card, cn, ProgressBar, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { WaitingWords } from "@/components/waiting-words";
import {
  countWords,
  nextWords,
  requiredCount,
} from "@/features/wedding-readiness/readiness.format";
import { weddingFunctionHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  clockSpan,
  comingWords,
  functionStatus,
  functionSummary,
  isOver,
  outsideWords,
  venueWords,
  whenWords,
} from "./functions.format";

/** What the functions' own page says of one besides: there its day is not a heading over it. */
export interface FunctionInFull {
  readonly wedding: Pick<WeddingProjectStaffView, "dateFrom" | "dateTo">;
  /** How many said yes; left out until somebody is asked to it, and for whoever may not know. */
  readonly coming?: number | undefined;
}

export interface FunctionTileProps {
  readonly projectId: string;
  readonly fn: WeddingFunction;
  /** What has to be right before it, for whoever reads the checks and once there are some. */
  readonly checks?: FunctionChecks | undefined;
  /** On the functions' own page, where a tile is larger and says all of it (AFuncsTeam). */
  readonly inFull?: FunctionInFull | undefined;
}

type TopProps = Pick<FunctionTileProps, "fn" | "checks"> & { readonly isLarge: boolean };

/** Its name, and how ready it is; where it stands for one without checks. */
function TileTop({ fn, checks, isLarge }: TopProps) {
  const { label, tone } = functionStatus(fn);
  return (
    <Row gap={3} justify="between" align="center" wrap>
      <Text
        variant="heading"
        accessibilityRole="none"
        className={cn("min-w-0 shrink", isLarge && "text-4xl")}
      >
        {fn.name}
      </Text>
      {checks ? (
        <Text weight="semibold" className={isLarge ? "text-md" : "text-sm"}>
          {countWords(checks, new Date())}
        </Text>
      ) : (
        <StatusMark label={label} tone={tone} />
      )}
    </Row>
  );
}

/** How many of its checks are met, as a bar. */
function ReadyBar({ checks, isLarge }: Pick<TopProps, "checks" | "isLarge">) {
  if (!checks) return null;
  const now = new Date();
  const { required, met } = requiredCount(checks, now);
  return (
    <ProgressBar
      value={required === 0 ? 0 : met / required}
      size={isLarge ? "md" : "sm"}
      label={`Ready, ${checks.function.name}`}
      valueText={countWords(checks, now)}
    />
  );
}

interface WordsProps {
  readonly lines: readonly string[];
  /** What somebody has still to see to. */
  readonly open: readonly string[];
}

/** When and where, how many come, then what is still open, in gold. */
function FullWords({ lines, open }: WordsProps) {
  return (
    <>
      <View>
        {lines.map((line) => (
          <Text key={line} className="text-md">
            {line}
          </Text>
        ))}
      </View>
      {open.map((words) => (
        <WaitingWords key={words}>{words}</WaitingWords>
      ))}
    </>
  );
}

function DayWords({ fn, checks }: Pick<FunctionTileProps, "fn" | "checks">) {
  const next = checks && nextWords(checks, new Date());
  return (
    <>
      {next ? <Text className="text-sm">{next}</Text> : null}
      <View>
        <Text tone="muted" className="text-sm">
          {[clockSpan(fn) ?? "No time yet", venueWords(fn)].filter(Boolean).join(", ")}
        </Text>
      </View>
    </>
  );
}

function wordsInFull({ fn, checks }: TopProps, { wedding, coming }: FunctionInFull): WordsProps {
  const now = new Date();
  const people = comingWords(coming, fn.guestEstimate);
  // With its checks at the top right, where it stands goes before how many come.
  const standing = checks ? functionStatus(fn).label : null;
  const isAhead = fn.status !== "cancelled" && !isOver(fn, now);
  return {
    lines: [
      [whenWords(fn), venueWords(fn)].filter(Boolean).join(", "),
      [standing, people].filter(Boolean).join(". "),
    ].filter((line) => line !== ""),
    open: [
      outsideWords(fn.functionDate, wedding),
      isAhead && checks ? nextWords(checks, now) : undefined,
    ].filter((words) => words !== undefined),
  };
}

/**
 * One function of a wedding: its name, when and where, and how ready it is; it opens the function's own page. On the
 * wedding's first page it stands under its day (AWedding); `inFull` is the functions' own page (AFuncsTeam).
 *
 *   <FunctionTile projectId={wedding.id} fn={sangeet} checks={checks.get(sangeet.id)} />
 *   <FunctionTile projectId={wedding.id} fn={sangeet} checks={checks.get(sangeet.id)} inFull={{ wedding, coming: 168 }} />
 */
export function FunctionTile({ projectId, fn, checks, inFull }: FunctionTileProps) {
  const link = usePageLink();
  const isLarge = inFull !== undefined;
  const isCounted =
    fn.status !== "cancelled" && (checks?.checks?.some(({ isRequired }) => isRequired) ?? false);
  const top: TopProps = { fn, checks: isCounted ? checks : undefined, isLarge };
  const full = inFull && wordsInFull(top, inFull);
  const spoken = full
    ? [fn.name, ...full.lines, top.checks && countWords(top.checks, new Date()), ...full.open]
    : [functionSummary(fn)];
  return (
    <Card
      className={cn("p-5", isLarge ? "grow gap-3.5 lg:px-7 lg:py-6" : "gap-3")}
      {...link(weddingFunctionHref(projectId, fn.id))}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      testID={`function-${fn.id}`}
    >
      <TileTop {...top} />
      <ReadyBar checks={top.checks} isLarge={isLarge} />
      {full ? <FullWords {...full} /> : <DayWords fn={fn} checks={top.checks} />}
    </Card>
  );
}
