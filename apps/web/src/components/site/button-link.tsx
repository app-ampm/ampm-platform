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

import { paperPillRingStyles } from "./site.styles";

/** The button looks a link may take on the site. */
export type ButtonLinkVariant = Extract<
  ButtonVariant,
  "primary" | "secondary" | "ink" | "paper" | "ghost"
>;

/** The kit's sizes, and `xl` for the one action that opens or closes a page (58, 60 on the boards). */
export type ButtonLinkSize = ButtonSize | "xl";

export interface ButtonLinkProps extends Omit<
  ComponentPropsWithoutRef<"a">,
  "href" | "className" | "children"
> {
  /** A page of the site ("/contact?type=demo") or a full URL. */
  readonly href: string;
  /** The words on the pill. */
  readonly children: ReactNode;
  /** primary (the main action: gold on night, the band's ink on a colour), secondary (outline), ink (midnight on paper), paper. */
  readonly variant?: ButtonLinkVariant | undefined;
  readonly size?: ButtonLinkSize | undefined;
  readonly icon?: SiteIconName | undefined;
  /** Lets words longer than a phone is wide run to a second line; one line otherwise. */
  readonly wraps?: boolean | undefined;
  /** Stretch across a column (the phone layout's stacked actions). */
  readonly fullWidth?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * A link that looks like the kit's Button: next/link with `buttonStyles` on the anchor and
 * `buttonLabelStyles` on the words, so the site's pills match the apps' buttons, hover, press and focus
 * ring included.
 *
 *   <ButtonLink href="/contact?type=demo" size="xl">Request a demo</ButtonLink>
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
        size === "xl" && "min-h-14.5 px-8",
        variant === "paper" && paperPillRingStyles,
        className,
      )}
      {...rest}
    >
      {icon ? <SiteIcon name={icon} className={label} /> : null}
      <span className={wraps ? label : cn(label, "whitespace-nowrap")}>{children}</span>
    </Link>
  );
}
