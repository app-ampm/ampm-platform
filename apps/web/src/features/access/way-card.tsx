import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { ButtonLink } from "@/components/site";

export interface WayCardProps {
  readonly name: string;
  /** What it costs, at the headline's size: "₹50,000", "Free". */
  readonly price: string;
  /** What the price buys: "For one month." */
  readonly text: string;
  readonly includes: readonly string[];
  readonly action: { readonly label: string; readonly href: string };
  /** The way AMPM would point to: on ivory, with the dark button. */
  readonly isFirst?: boolean | undefined;
}

/** One way in: what it costs, what it opens, and the button for it. */
export function WayCard({ name, price, text, includes, action, isFirst = false }: WayCardProps) {
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded px-5 py-8 text-primary md:p-11",
        isFirst ? "on-ivory bg-surface" : "bg-surface-elevated",
      )}
    >
      <h3 className={textStyles({ weight: "bold" })}>{name}</h3>
      <p className={cn(textStyles({ variant: "title" }), "text-5xl md:text-6xl xl:text-6.5xl")}>
        {price}
      </p>
      <p className={textStyles({ tone: "body" })}>{text}</p>
      <ul className="mb-4 mt-2.5">
        {includes.map((line) => (
          <li key={line} className="flex gap-3 border-t border-subtle py-3">
            <SiteIcon name="check" className="mt-0.5 size-5 shrink-0 text-accent" />
            <span className={textStyles()}>{line}</span>
          </li>
        ))}
      </ul>
      <ButtonLink
        href={action.href}
        variant={isFirst ? "ink" : "secondary"}
        size="lg"
        fullWidth
        className="mt-auto"
      >
        {action.label}
      </ButtonLink>
    </li>
  );
}
