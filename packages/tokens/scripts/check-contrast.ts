import {
  colors,
  surfaceScopes,
  type ColorName,
  type Hex,
  type SurfaceScope,
  type SurfaceScopeName,
} from "../src/colors.ts";
import {
  MIN_SHAPE_CONTRAST,
  MIN_TEXT_CONTRAST,
  colourScopeSurfaces,
  contrastPairs,
  groundScopes,
  neutralScopes,
  shapePairs,
  type GroundScopeName,
} from "../src/contrast-pairs.ts";
import { contrast } from "./contrast.ts";

/*
 * What `pnpm tokens:build` refuses to write: a pair of colours that cannot be read or seen, on any card, on either of
 * the pages the card can stand on.
 */

export interface MeasuredPair {
  /** What the page around it stands on: a card takes from there whatever it does not say itself. */
  readonly ground: GroundScopeName;
  readonly scope: SurfaceScopeName;
  readonly text: ColorName;
  readonly on: ColorName;
  readonly ratio: number;
  readonly min: number;
  readonly use: string;
}

const isGround = (scope: SurfaceScopeName): scope is GroundScopeName =>
  (groundScopes as readonly SurfaceScopeName[]).includes(scope);

/** Each scope on each page it can stand on, with the colours it has there. A ground stands on itself. */
function placedScopes() {
  return (Object.entries(surfaceScopes) as [SurfaceScopeName, SurfaceScope][]).flatMap(
    ([scope, overrides]) =>
      (isGround(scope) ? [scope] : groundScopes).map((ground) => {
        const around: SurfaceScope = surfaceScopes[ground];
        const value = (name: ColorName): Hex =>
          overrides[name] ?? around[name] ?? colors[name].dark;
        return { ground, scope, value };
      }),
  );
}

/** Every pair each scope draws, measured with the scope's own values on every page it can stand on. */
export function scopePairs(): MeasuredPair[] {
  return placedScopes().flatMap(({ ground, scope, value }) =>
    contrastPairs
      .filter((pair) => scope === "on-night" || !pair.nightOnly)
      .filter((pair) => neutralScopes.includes(scope) || colourScopeSurfaces.includes(pair.on))
      .map((pair) => ({
        ground,
        scope,
        text: pair.text,
        on: pair.on,
        ratio: contrast(value(pair.text), value(pair.on)),
        min: pair.min ?? MIN_TEXT_CONTRAST,
        use: pair.use,
      })),
  );
}

/** The focus ring and the lines of buttons and boxes, on every neutral surface. */
function shapeFailures(): string[] {
  return placedScopes()
    .filter(({ scope }) => neutralScopes.includes(scope))
    .flatMap(({ ground, scope, value }) =>
      shapePairs.flatMap(({ shape, on, use }) => {
        const ratio = contrast(value(shape), value(on));
        return ratio < MIN_SHAPE_CONTRAST
          ? `${scope} (${ground}): ${shape} on ${on} is ${ratio.toFixed(2)}:1, needs ${MIN_SHAPE_CONTRAST}:1 (${use})`
          : [];
      }),
    );
}

/**
 * Every pair in `contrastPairs`, in both schemes and inside each surface scope, against its own minimum
 * (4.5:1 unless it says otherwise), and every pair in `shapePairs` against 3:1.
 */
export function contrastFailures(): string[] {
  const failures: string[] = scopePairs()
    .filter((pair) => pair.ratio < pair.min)
    .map(
      (pair) =>
        `${pair.scope} (${pair.ground}): ${pair.text} on ${pair.on} is ${pair.ratio.toFixed(2)}:1, needs ${pair.min}:1 (${pair.use})`,
    );
  failures.push(...shapeFailures());
  for (const scheme of ["light", "dark"] as const) {
    for (const pair of contrastPairs) {
      const min = pair.min ?? MIN_TEXT_CONTRAST;
      const ratio = contrast(colors[pair.text][scheme], colors[pair.on][scheme]);
      if (ratio < min)
        failures.push(
          `${scheme}: ${pair.text} on ${pair.on} is ${ratio.toFixed(2)}:1, needs ${min}:1 (${pair.use})`,
        );
    }
  }
  return failures;
}

export function checkContrast(): void {
  const failures = contrastFailures();
  if (failures.length > 0) {
    throw new Error(
      `tokens: colour pairs below their contrast minimum\n  ${failures.join("\n  ")}`,
    );
  }
}
