import { cn } from "@ampm/ui/styles";

/** One room of the drawing: its name and what it says of the guests, over its middle. */
export interface PlanRoom {
  readonly name: string;
  readonly line: string;
}

export interface GroundPlanProps {
  /** What the drawing shows, for a screen reader: it reads this instead of the lines. */
  readonly label: string;
  /** The four rooms' words, where the drawing is an example with functions in it. */
  readonly rooms?: Readonly<Record<"court" | "terrace" | "hall" | "lawn", PlanRoom>> | undefined;
  readonly className?: string | undefined;
}

const range = (from: number, to: number, step: number): readonly number[] =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);

/** The columns: along the lawn, down both sides of the hall, and around the court. */
const LAWN_COLUMNS = range(310, 814, 36).map((x) => [x, 404] as const);
const HALL_COLUMNS = range(580, 788, 52).flatMap((x) => [[x, 128] as const, [x, 300] as const]);
const COURT_COLUMNS = [
  ...range(330, 478, 37).map((x) => [x, 326] as const),
  ...[258, 292].flatMap((y) => [[330, y] as const, [478, y] as const]),
];

/** The trees at the ends of the lawn and in the court: middle and radius. */
const TREES = [
  [404, 273, 20],
  [884, 470, 20],
  [884, 518, 14],
  [276, 470, 18],
  [276, 512, 13],
] as const;

/** The lake in front of the lawn, line by line. */
const WATER = [
  "M60 566H690M745 566H900",
  "M97 579H629M774 579H857",
  "M84 592H658M773 592H884",
  "M71 605H687M772 605H841",
  "M108 618H626M771 618H868",
  "M95 631H655M770 631H895",
];

/** The bedrooms in the left wing, each with its door. */
const BEDROOM_DOORS = [156, 234, 312];

const WALLS = [
  "M84 84H262V396H232M200 396H84V84",
  "M262 152H506V210M506 256V356H430M380 356H300V152",
  "M506 90H842V214M842 262V338H716M668 338H506",
];

const DOORS = [
  ["M842 214h-46", "M796 214a46 46 0 0046 46"],
  ["M506 210h44", "M550 210a44 44 0 01-44 44"],
  ["M668 338h46", "M714 338a46 46 0 01-46 46"],
  ["M380 356h44", "M424 356a44 44 0 01-44 44"],
] as const;

/** The spokes that make a circle a tree on a plan. */
function spokes(x: number, y: number, radius: number): string {
  return range(0, 7, 1)
    .map((turn) => {
      const angle = (turn * Math.PI) / 4;
      return `M${x} ${y}L${Math.round(x + radius * Math.cos(angle))} ${Math.round(y + radius * Math.sin(angle))}`;
    })
    .join("");
}

function Trees() {
  return TREES.map(([x, y, radius]) => (
    <g key={`${x}-${y}`} strokeWidth={0.9}>
      <circle cx={x} cy={y} r={radius} />
      <path d={spokes(x, y, radius)} />
    </g>
  ));
}

function Columns() {
  return (
    <g className="fill-current" stroke="none">
      {[...LAWN_COLUMNS, ...COURT_COLUMNS].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={4} />
      ))}
      {HALL_COLUMNS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={5} />
      ))}
    </g>
  );
}

function Doors() {
  return (
    <>
      {DOORS.map(([leaf, swing]) => (
        <g key={leaf}>
          <path d={leaf} strokeWidth={2.5} />
          <path d={swing} strokeWidth={1} />
        </g>
      ))}
      {BEDROOM_DOORS.map((y) => (
        <g key={y}>
          <path d={`M172 ${y}h-22M172 ${y}h22`} strokeWidth={2.5} />
          <path d={`M150 ${y}a22 22 0 0122-22M194 ${y}a22 22 0 00-22-22`} strokeWidth={1} />
        </g>
      ))}
    </>
  );
}

/** The walls, the bedrooms, the lawn with its steps, and the water. */
function Building() {
  return (
    <>
      <g className="stroke-strong" strokeWidth={1}>
        {WATER.map((line) => (
          <path key={line} d={line} />
        ))}
      </g>
      <path d="M60 550H700M740 550H900M300 416H860M262 396H300" strokeWidth={2} />
      <path
        d="M700 534V612H740V534M700 550h40M700 566h40M700 582h40M700 598h40"
        strokeWidth={1.3}
      />
      <g strokeWidth={8} strokeLinecap="square">
        {WALLS.map((wall) => (
          <path key={wall} d={wall} />
        ))}
      </g>
      <path
        d="M172 84V396M84 162H172M172 162H262M84 240H172M172 240H262M84 318H172M172 318H262"
        strokeWidth={2}
      />
      <path d="M306 56H502V142H306Z" strokeWidth={1.6} strokeDasharray="9 6" />
      <path d="M300 430H860V534H300Z" strokeWidth={1.3} strokeDasharray="3 6" />
      <rect x={377} y={246} width={54} height={54} strokeWidth={1.2} />
    </>
  );
}

/** Where a room's words stand, and the ink that reads on its floor. */
const ROOM_WORDS = {
  court: { x: 404, y: 200, ink: "fill-primary" },
  terrace: { x: 404, y: 98, ink: "fill-primary" },
  hall: { x: 674, y: 212, ink: "fill-primary" },
  lawn: { x: 580, y: 480, ink: "on-gold fill-primary" },
} as const;

function RoomWords({ rooms }: { readonly rooms: NonNullable<GroundPlanProps["rooms"]> }) {
  return (
    <g stroke="none" textAnchor="middle">
      {(Object.keys(ROOM_WORDS) as (keyof typeof ROOM_WORDS)[]).map((room) => {
        const { x, y, ink } = ROOM_WORDS[room];
        return (
          <g key={room} className={ink}>
            {/* Larger on a phone, where the whole drawing is less than half its size. */}
            <text x={x} y={y} className="font-sans-bold text-3xl web:font-bold md:text-lg">
              {rooms[room].name}
            </text>
            <text
              x={x}
              dy={28}
              y={y}
              className="font-sans-medium text-2xl web:font-medium md:text-base"
            >
              {rooms[room].line}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * The plan of a lakeside hotel nobody owns: a wing of bedrooms, a court, a hall, and a lawn along the water. An
 * illustration, drawn in the ink around it; with `rooms` it is an example of functions placed in their venues.
 *
 *   <GroundPlan label="Ground plan of a lakeside venue" className="text-primary" />
 */
export function GroundPlan({ label, rooms, className }: GroundPlanProps) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="40 30 880 620"
      fill="none"
      stroke="currentColor"
      className={cn("h-auto w-full", className)}
    >
      <g stroke="none">
        {/* The lawn: gold on any ground, as its own scope's surface, and a light tint of it where no function stands on it. */}
        <g className="on-gold">
          <rect
            x={300}
            y={430}
            width={560}
            height={104}
            className="fill-surface"
            fillOpacity={rooms ? 1 : 0.4}
          />
        </g>
        <rect x={510} y={94} width={328} height={240} className="fill-surface-elevated" />
        <rect x={306} y={166} width={196} height={176} className="fill-surface-elevated" />
        {rooms ? (
          <rect x={306} y={56} width={196} height={86} className="fill-surface-elevated" />
        ) : null}
      </g>
      <Building />
      <Columns />
      <Doors />
      <Trees />
      {rooms ? <RoomWords rooms={rooms} /> : null}
    </svg>
  );
}
