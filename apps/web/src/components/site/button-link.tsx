import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import {
  buttonLabelStyles,
  buttonStyles,
  cn,
  type ButtonSize,
  type ButtonVariant,
} from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { ivoryPillRingStyles } from "./site.styles";

/** The button looks a link may take on the site. */
export type ButtonLinkVariant = Extract<
  ButtonVariant,
  "primary" | "gold" | "secondary" | "ink" | "ivory" | "ghost"
>;

/** The kit's sizes, and `xl` for the one action that opens or closes a page (58, 60 on the boards). */
export type ButtonLinkSize = ButtonSize | "xl";

export interface ButtonLinkProps extends Omit<
  ComponentPropsWithoutRef<"a">,
  "href" | "className" | "children"
> {
  /** A page of the site ("/contact?type=demo") or a full URL. */
  readonly href: string;
  /** The words on it. */
  readonly children: ReactNode;
  /** primary (gold; obsidian on an ivory or gold band), gold (gold on an ivory band too), secondary (outline), ink, ivory. */
  readonly variant?: ButtonLinkVariant | undefined;
  readonly size?: ButtonLinkSize | undefined;
  readonly icon?: SiteIconName | undefined;
  /** Gives up width to what stands beside it, and runs to a second line for it; otherwise only where a line has no room. */
  readonly wraps?: boolean | undefined;
  /** Stretch across a column (the phone layout's stacked actions). */
  readonly fullWidth?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * A link that looks like the kit's Button: next/link with `buttonStyles` on the anchor and
 * `buttonLabelStyles` on the words, so the site's buttons match the apps', hover, press and focus
 * ring included.
 *
 *   <ButtonLink href="/contact?type=demo" size="xl">Open the free demo</ButtonLink>
 *   <ButtonLink href={whatsApp} variant="secondary" icon="message-circle">WhatsApp</ButtonLink>
 */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  icon,
  wraps = false,
  fullWidth = false,
  className,
  ...rest
}: ButtonLinkProps) {
  const kitSize = size === "xl" ? "lg" : size;
  const label = buttonLabelStyles({ variant, size: kitSize });
  return (
    <Link
      href={href}
      className={cn(
        buttonStyles({ variant, size: kitSize, fullWidth }),
        !wraps && "shrink-0",
        "max-w-full",
        size === "xl" && "min-h-14.5 px-8",
        variant === "ivory" && ivoryPillRingStyles,
        className,
      )}
      {...rest}
    >
      {icon ? <SiteIcon name={icon} className={label} /> : null}
      <span className={cn(label, "text-center")}>{children}</span>
    </Link>
  );
}
