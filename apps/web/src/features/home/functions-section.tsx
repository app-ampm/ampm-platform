import { cn, textStyles } from "@ampm/ui/styles";

import { Photo } from "@/components/site";

import { FUNCTION_PANELS, type FunctionPanel } from "./home-content";
import { FUNCTIONS_HEADING_ID } from "./home-ids";

/** One function: its photograph, with its name and its line on the dark foot of it. */
function Panel({ panel }: { readonly panel: FunctionPanel }) {
  return (
    <li className="on-night relative flex h-64 flex-col justify-end gap-2 overflow-hidden px-5 pb-5.5 text-primary lg:h-112 lg:px-7 lg:pb-7.5">
      {/* Absolute: the photograph lies behind the words. */}
      <Photo
        name={panel.photo}
        fade="card"
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="absolute inset-0"
      />
      <h3 className={cn(textStyles({ variant: "title" }), "relative text-3xl lg:text-4xl")}>
        {panel.name}
      </h3>
      <p className={cn(textStyles({ tone: "primary" }), "relative hidden max-w-56 lg:block")}>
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
        Every function, in its own light
      </h2>
      <ul className="grid grid-cols-2 lg:grid-cols-4">
        {FUNCTION_PANELS.map((panel) => (
          <Panel key={panel.key} panel={panel} />
        ))}
      </ul>
    </section>
  );
}
