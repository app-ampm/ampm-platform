import { Pressable, View } from "react-native";

import type { FunctionChecks } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  Grid,
  ProgressBar,
  Row,
  Text,
  useArrowKeys,
  useLayoutAt,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { countWords, functionWhen, readinessLook, requiredCount } from "./readiness.format";

export interface FunctionTilesProps {
  readonly functions: readonly FunctionChecks[];
  /** The function whose checks show under them. */
  readonly shownId: string;
  readonly onShow: (functionId: string) => void;
  readonly now: Date;
}

interface TileProps {
  readonly entry: FunctionChecks;
  readonly now: Date;
  readonly isShown: boolean;
  readonly onPress: () => void;
}

/** Said on its tile only where the count of its checks doesn't tell it. */
const SAID = new Set<FunctionChecks["readiness"]>(["blocked", "live", "completed"]);

function TileTop({ entry, now, isShown }: Omit<TileProps, "onPress">) {
  const { required, met } = requiredCount(entry, now);
  const count = `${String(met)} of ${String(required)}`;
  return (
    <>
      {/* Where both have no room in one line the count goes under the name, which would break in two. */}
      <Row gap={3} justify="between" align="center" wrap className="gap-y-0">
        <Text variant="heading" accessibilityRole="none" className="min-w-0 shrink">
          {entry.function.name}
        </Text>
        <Text weight="semibold" tone={entry.checks ? "primary" : "muted"} className="text-sm">
          {entry.checks ? count : "No checks yet"}
        </Text>
      </Row>
      <ProgressBar
        value={required === 0 ? 0 : met / required}
        size="sm"
        label={`Ready, ${entry.function.name}`}
        valueText={entry.checks ? countWords(entry, now) : "No checks yet"}
        // What is still to come shows on the brown of the one chosen too.
        className={isShown ? "bg-surface-elevated" : ""}
      />
    </>
  );
}

function Tile({ entry, now, isShown, onPress }: TileProps) {
  const { function: fn, readiness, checks } = entry;
  const isPhone = !useLayoutAt("md");
  const look = readinessLook(readiness);
  const mark = checks && SAID.has(readiness) ? look : undefined;
  const count = checks ? countWords(entry, now) : "No checks yet";
  const said = [fn.name, count, mark?.label, functionWhen(entry), fn.venue].filter(Boolean);
  return (
    <Pressable
      role="tab"
      aria-selected={isShown}
      accessibilityLabel={said.join(", ")}
      onPress={onPress}
      className={cn(
        "flex-1 gap-2.5 rounded p-5 md:px-6",
        isShown ? "bg-highlight" : "bg-surface-elevated web:hover:bg-surface-inset",
        focusRingStyles,
      )}
      testID={`checks-of-${fn.id}-tab`}
    >
      <TileTop entry={entry} now={now} isShown={isShown} />
      <View>
        <Row gap={3} justify="between" align="center" wrap>
          <Text className="text-sm">{functionWhen(entry)}</Text>
          {mark ? <StatusMark label={mark.label} tone={mark.tone} /> : null}
        </Row>
        {/* On a phone they stand one under another, and only the one that shows says where. */}
        {fn.venue && (isShown || !isPhone) ? (
          <Text className="text-sm" numberOfLines={1}>
            {fn.venue}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Four abreast where that fills the rows, three otherwise. */
const abreast = (count: number) => (count === 4 || count > 6 ? 4 : 3);

/**
 * The wedding's functions, how many of its checks each has met and when it is (AReady): a press shows its checks under
 * them, and the one that shows is brown.
 *
 *   <FunctionTiles functions={functions} shownId={shownId} onShow={setShownId} now={now} />
 */
export function FunctionTiles({ functions, shownId, onShow, now }: FunctionTilesProps) {
  const arrowKeys = useArrowKeys("tab");
  return (
    <View role="tablist" aria-label="Functions" {...arrowKeys} testID="checks-functions">
      <Grid columns={{ base: 1, md: 2, lg: abreast(functions.length) }} gap={4} narrowest={224}>
        {functions.map((entry) => (
          <Tile
            key={entry.function.id}
            entry={entry}
            now={now}
            isShown={entry.function.id === shownId}
            onPress={() => onShow(entry.function.id)}
          />
        ))}
      </Grid>
    </View>
  );
}
