import { cn, textStyles } from "@ampm/ui/styles";

import { ArchImage, bandGroundStyles } from "@/components/site";

import { FUNCTION_PANELS, type FunctionPanel } from "./home-content";
import { FUNCTIONS_HEADING_ID } from "./home-ids";

/** One function: its arch, its name and its line, on its own colour from edge to edge. */
function Panel({ panel }: { readonly panel: FunctionPanel }) {
  return (
    <li
      className={cn(
        bandGroundStyles({ ground: panel.key }),
        "flex flex-col items-center gap-2 px-5 pb-5.5 pt-6.5 text-center lg:gap-4.5 lg:px-7 lg:pb-11 lg:pt-13",
      )}
    >
      <ArchImage
        name={panel.key}
        width={236}
        height={280}
        edge="pearl"
        className="h-auto w-36 max-w-full lg:w-auto"
      />
      <h3 className={cn(textStyles({ variant: "title" }), "text-3xl lg:text-4xl xl:text-5xl")}>
        {panel.name}
      </h3>
      <p
        className={cn(
          textStyles({ weight: "semibold", align: "center" }),
          "hidden max-w-56 lg:block lg:text-lg",
        )}
      >
        {panel.line}
      </p>
    </li>
  );
}

/** The four functions side by side, two by two on a phone. The heading is for screen readers. */
export function FunctionsSection() {
  return (
    <section aria-labelledby={FUNCTIONS_HEADING_ID}>
      <h2 id={FUNCTIONS_HEADING_ID} className="sr-only">
        Every function, in its own colours
      </h2>
      <ul className="grid grid-cols-2 lg:grid-cols-4">
        {FUNCTION_PANELS.map((panel) => (
          <Panel key={panel.key} panel={panel} />
        ))}
      </ul>
    </section>
  );
}
