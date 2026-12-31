import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

/** done: ivory with a gold tick. todo: gold with an alert, for what waits for the person. quiet: the rest. */
export type StateLook = "done" | "todo" | "quiet";

const INK = { done: "primary", todo: "accent", quiet: "muted" } as const;
const ICON = { done: "check", todo: "alert-circle", quiet: null } as const;

/**
 * How far something is, in words, with an icon where they call for a look. The words carry the meaning.
 *
 *   <StateWords look="done">Done</StateWords>
 */
export function StateWords({
  look,
  children,
  className,
}: {
  readonly look: StateLook;
  readonly children: ReactNode;
  readonly className?: string | undefined;
}) {
  const icon = ICON[look];
  const words = textStyles({ variant: look === "quiet" ? "bodySmall" : "label", tone: INK[look] });
  return (
    <span className={cn("inline-flex min-w-0 flex-row items-center gap-2", className)}>
      {icon ? <SiteIcon name={icon} className="size-4 text-accent" /> : null}
      <span className={cn(words, "text-sm lg:text-sm")}>{children}</span>
    </span>
  );
}
