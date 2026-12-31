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
  neutralScopes,
  shapePairs,
} from "../src/contrast-pairs.ts";
import { contrast } from "./contrast.ts";

/*
 * What `pnpm tokens:build` refuses to write: a pair of colours that cannot be read or seen, on the page or on any card.
 */

export interface MeasuredPair {
  readonly scope: SurfaceScopeName;
  readonly text: ColorName;
  readonly on: ColorName;
  readonly ratio: number;
  readonly min: number;
  readonly use: string;
}

/** Each scope with the colours it has: what it does not say itself it takes from the page. */
function placedScopes() {
  return (Object.entries(surfaceScopes) as [SurfaceScopeName, SurfaceScope][]).map(
    ([scope, overrides]) => {
      const value = (name: ColorName): Hex => overrides[name] ?? colors[name].dark;
      return { scope, value };
    },
  );
}

/** Every pair each scope draws, measured with the scope's own values. */
export function scopePairs(): MeasuredPair[] {
  return placedScopes().flatMap(({ scope, value }) =>
    contrastPairs
      .filter((pair) => scope === "on-night" || !pair.nightOnly)
      .filter((pair) => neutralScopes.includes(scope) || colourScopeSurfaces.includes(pair.on))
      .map((pair) => ({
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
    .flatMap(({ scope, value }) =>
      shapePairs.flatMap(({ shape, on, use }) => {
        const ratio = contrast(value(shape), value(on));
        return ratio < MIN_SHAPE_CONTRAST
          ? `${scope}: ${shape} on ${on} is ${ratio.toFixed(2)}:1, needs ${MIN_SHAPE_CONTRAST}:1 (${use})`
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
        `${pair.scope}: ${pair.text} on ${pair.on} is ${pair.ratio.toFixed(2)}:1, needs ${pair.min}:1 (${pair.use})`,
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
