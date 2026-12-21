/** A metric as Prometheus reads it: its name, kind, what it means and its value. */
export interface MetricFamily {
  readonly name: string;
  readonly type: "counter" | "gauge";
  readonly help: string;
  readonly value: number;
}

/**
 * The metrics in Prometheus's text exposition format (version 0.0.4), each with its HELP and TYPE.
 * Written by hand: the API exposes a few totals read from its own tables and needs no client library
 * (D-247).
 *
 * @example
 * exposition([{ name: "ampm_up", type: "gauge", help: "Always 1.", value: 1 }]);
 * // "# HELP ampm_up Always 1.\n# TYPE ampm_up gauge\nampm_up 1\n"
 */
export function exposition(families: readonly MetricFamily[]): string {
  return families
    .map(
      ({ name, type, help, value }) =>
        `# HELP ${name} ${help}\n# TYPE ${name} ${type}\n${name} ${value}\n`,
    )
    .join("");
}

/** The content type Prometheus expects of the text format. */
export const EXPOSITION_CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8";
