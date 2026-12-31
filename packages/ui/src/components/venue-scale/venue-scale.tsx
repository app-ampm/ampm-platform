import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";

import { colors } from "@ampm/tokens";

import { useBreakpoint } from "../../hooks/use-breakpoint";
import { cn } from "../../lib/cn";
import { useLayoutAt } from "../layout/use-layout-at";
import { Text } from "../text";
import {
  drawTables,
  planVenues,
  VENUE_GAP,
  type DrawnRow,
  type DrawnVenue,
  type ScaledVenue,
} from "./venue-scale.layout";

const WALL = colors.accent.dark;
const FLOOR = colors["surface-elevated"].dark;
const TAKEN = colors.brand.dark;
const SPARE = colors.strong.dark;

/** The wall's own thickness: thick and whole indoors, thin and dashed where there is none. */
const WALLS = { indoor: 4, openAir: 1.5 } as const;

interface VenueDrawingProps {
  readonly drawn: DrawnVenue<ScaledVenue>;
  readonly guests: number | null;
  readonly pointsPerMetre: number;
}

/** One venue from above: its walls, and its tables of ten. */
function VenueDrawing({ drawn, guests, pointsPerMetre }: VenueDrawingProps) {
  const { venue, width, height } = drawn;
  const wall = venue.isOpenAir ? WALLS.openAir : WALLS.indoor;
  const { radius, tables } = drawTables(drawn, guests, pointsPerMetre);
  return (
    <Svg width={width} height={height}>
      <Rect
        x={wall / 2}
        y={wall / 2}
        width={Math.max(width - wall, 1)}
        height={Math.max(height - wall, 1)}
        fill={FLOOR}
        stroke={WALL}
        strokeWidth={wall}
        {...(venue.isOpenAir ? { strokeDasharray: "7 5" } : {})}
      />
      {tables.map(({ x, y, isTaken }) => (
        <Circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          // A line lies half outside its circle.
          r={isTaken ? radius : radius - 0.5}
          fill={isTaken ? TAKEN : "none"}
          stroke={isTaken ? TAKEN : SPARE}
          strokeWidth={isTaken ? 0 : 1.25}
        />
      ))}
    </Svg>
  );
}

const SCALE_METRES = 10;

/** How long ten metres are, at the scale of the drawings. */
function ScaleBar({ pointsPerMetre }: { readonly pointsPerMetre: number }) {
  return (
    <View className="flex-row items-center gap-2.5 pt-4" testID="venue-scale-bar">
      <View
        className="h-2 border-x border-b border-accent"
        style={{ width: SCALE_METRES * pointsPerMetre }}
      />
      <Text variant="bodySmall" className="lg:text-sm">
        {`${SCALE_METRES} metres`}
      </Text>
    </View>
  );
}

export interface VenueScaleProps<Venue extends ScaledVenue> {
  /** Only those with a length and a width: one without them has its name and its numbers, and no drawing. */
  readonly venues: readonly Venue[];
  /** How many are coming, so that their tables are gold; null draws every table gold. */
  readonly guests: number | null;
  /** Under each drawing: its name, its size, how many it seats. The drawing itself says nothing to a screen reader. */
  readonly renderWords: (venue: Venue) => ReactNode;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

type VenueRowProps<Venue extends ScaledVenue> = Pick<
  VenueScaleProps<Venue>,
  "guests" | "renderWords"
> & {
  readonly row: DrawnRow<Venue>;
  readonly pointsPerMetre: number;
  readonly isFirst: boolean;
  /** One under another, each with a rule over it. */
  readonly isRuled: boolean;
};

function VenueRow<Venue extends ScaledVenue>({
  row,
  guests,
  pointsPerMetre,
  renderWords,
  isFirst,
  isRuled,
}: VenueRowProps<Venue>) {
  return (
    <View
      className={cn("flex-row items-start", isRuled && "border-t border-subtle pt-5.5")}
      style={{ gap: VENUE_GAP }}
    >
      {row.venues.map((drawn, index) => (
        <View key={drawn.venue.id} style={{ width: drawn.column }}>
          {/* The drawings of a row stand on one floor. */}
          <View className="justify-end" style={{ height: row.height }} aria-hidden>
            <VenueDrawing drawn={drawn} guests={guests} pointsPerMetre={pointsPerMetre} />
          </View>
          {isFirst ? (
            <View className="h-10">
              {index === 0 ? <ScaleBar pointsPerMetre={pointsPerMetre} /> : null}
            </View>
          ) : null}
          <View className="pt-4">{renderWords(drawn.venue)}</View>
        </View>
      ))}
    </View>
  );
}

/** Until the page has been measured, from its window and its usual edges. */
const EDGES = 80;

/**
 * Every venue of a hotel at one scale, from its length and its width (AHotel's "The venues, to scale"): solid walls
 * indoors, a dashed line in the open air, and a circle for each table of ten, gold for the guests who are coming. Side
 * by side at a desk, one under another on a phone.
 *
 *   <VenueScale venues={venues} guests={260} renderWords={(venue) => <VenueWords venue={venue} />} />
 */
export function VenueScale<Venue extends ScaledVenue>({
  venues,
  guests,
  renderWords,
  className,
  testID,
}: VenueScaleProps<Venue>) {
  const window = useBreakpoint().width;
  const isStacked = !useLayoutAt("md");
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? Math.max(window - EDGES, 0);
  const { pointsPerMetre, rows } = planVenues(venues, { width, isStacked });
  const onLayout = (event: LayoutChangeEvent) =>
    setMeasured(Math.floor(event.nativeEvent.layout.width));
  return (
    <View className={cn("gap-5.5 md:gap-10", className)} onLayout={onLayout} testID={testID}>
      {rows.map((row, index) => (
        <VenueRow
          key={row.venues[0]?.venue.id}
          row={row}
          guests={guests}
          pointsPerMetre={pointsPerMetre}
          renderWords={renderWords}
          isFirst={index === 0}
          isRuled={isStacked}
        />
      ))}
    </View>
  );
}

/** What the circles are, beside the title of the drawings; the second line only where some tables are spare. */
export function VenueScaleKey({ hasGuests }: { readonly hasGuests: boolean }) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-6 gap-y-2" testID="venue-scale-key">
      <View className="flex-row items-center gap-2.5">
        <View className="h-4 w-4 rounded-full bg-brand" />
        <Text variant="bodySmall" className="lg:text-sm">
          {hasGuests ? "A table of ten for your guests" : "A table of ten"}
        </Text>
      </View>
      {hasGuests ? (
        <View className="flex-row items-center gap-2.5">
          <View className="h-4 w-4 rounded-full border-1.5 border-strong" />
          <Text variant="bodySmall" className="lg:text-sm">
            Spare table
          </Text>
        </View>
      ) : null}
    </View>
  );
}
