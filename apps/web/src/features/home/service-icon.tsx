/** The strip's six outlines (Main), drawn finer and larger than the kit's icons. */
const OUTLINES = {
  property: ["M4 30h26M9 30V9h16v21M13 14h2M19 14h2M13 19h2M19 19h2M15 30v-6h4v6M13 9V5h8v4"],
  layers: ["M17 5l12 6-12 6L5 11zM5 17l12 6 12-6M5 23l12 6 12-6"],
  place: [
    "M17 31s10-9.5 10-17A10 10 0 007 14c0 7.5 10 17 10 17z",
    "M17 10.4a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2z",
  ],
  bell: ["M4 26h26M7 26a10 10 0 0120 0M17 16v-3M14.5 11.5h5M6 30h22"],
  advice: ["M5 7h24v17H16l-6 5v-5H5zM11 13h12M11 18h8"],
  box: ["M17 4l12 6.5v13L17 30 5 23.5v-13zM5 10.5L17 17l12-6.5M17 17v13"],
} as const satisfies Record<string, readonly string[]>;

export type ServiceIconName = keyof typeof OUTLINES;

/** One service's outline, in the ink around it. Always beside the service's name, so screen readers skip it. */
export function ServiceIcon({ name }: { readonly name: ServiceIconName }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 34 34"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      className="size-9 shrink-0 text-accent"
    >
      {OUTLINES[name].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
