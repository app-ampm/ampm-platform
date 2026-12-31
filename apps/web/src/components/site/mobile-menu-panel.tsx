"use client";

import Link from "next/link";
import { useRef, type RefObject } from "react";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { reachableChannels } from "@/components/contact/contact-channels";

import { ButtonLink } from "./button-link";
import { SITE_COPY } from "./site-copy";
import { CLIENT_SIGN_IN_URL, DEMO_HREF, ENQUIRY_HREF, type SiteNavLink } from "./site-links";
import { useDialogFocus } from "./use-dialog-focus";
import { Wordmark } from "./wordmark";

export interface MobileMenuPanelProps {
  /** The id the menu button's aria-controls names. */
  readonly id: string;
  readonly links: readonly SiteNavLink[];
  readonly isOpen: boolean;
  /** Closes the panel and returns focus to the menu button. */
  readonly onClose: () => void;
}

interface MenuBarProps {
  readonly closeRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}

/** The bar's own padding, so the close button lands exactly where the menu button was. */
function MenuBar({ closeRef, onClose }: MenuBarProps) {
  return (
    <div className="flex items-center justify-between py-3 lg:py-6">
      <Wordmark onNavigate={onClose} />
      <button
        ref={closeRef}
        type="button"
        aria-label={SITE_COPY.closeMenu}
        onClick={onClose}
        className={cn(
          "-mr-2.5 flex size-11 cursor-pointer items-center justify-center rounded-full",
          focusRingStyles,
        )}
      >
        <SiteIcon name="x" className="size-6 text-primary" />
      </button>
    </div>
  );
}

type MenuPagesProps = Pick<MobileMenuPanelProps, "links" | "onClose">;

/** The pages in Cormorant Garamond, a line under each and an arrow at its end. */
function MenuPages({ links, onClose }: MenuPagesProps) {
  return (
    <nav aria-label={SITE_COPY.menuNav}>
      <ul className="flex flex-col">
        {links.map(({ href, label }) => (
          <li key={href} className="border-b border-subtle">
            <Link
              href={href}
              onClick={onClose}
              className={cn(
                textStyles({ variant: "heading" }),
                "flex min-h-15.5 items-center justify-between gap-4 rounded-sm text-4xl",
                focusRingStyles,
              )}
            >
              {label}
              <SiteIcon name="arrow-right" className="size-5 text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The conversation, then the client's way in beside the demo, or AMPM's WhatsApp once it has a number. */
function MenuActions({ onClose }: Pick<MenuBarProps, "onClose">) {
  const direct = reachableChannels().filter(({ key }) => key === "phone" || key === "whatsapp");
  return (
    <div className="mt-auto flex flex-col gap-3">
      <ButtonLink href={ENQUIRY_HREF} size="lg" fullWidth onClick={onClose}>
        {SITE_COPY.startConversation}
      </ButtonLink>
      <div className="grid grid-cols-2 gap-3">
        <ButtonLink href={CLIENT_SIGN_IN_URL} variant="secondary" fullWidth className="px-2.5">
          {SITE_COPY.clientSignIn}
        </ButtonLink>
        <ButtonLink
          href={DEMO_HREF}
          variant="secondary"
          fullWidth
          className="px-2.5"
          onClick={onClose}
        >
          {SITE_COPY.demo}
        </ButtonLink>
        {direct.map(({ key, href, label, icon }) => (
          <ButtonLink
            key={key}
            href={href}
            variant="secondary"
            icon={icon}
            fullWidth
            className="px-2.5"
          >
            {label}
          </ButtonLink>
        ))}
      </div>
    </div>
  );
}

/**
 * The menu below 1280 (AwMenu): the whole screen, on obsidian. A modal dialog: focus moves in to its close button, Tab
 * stays inside, Escape or any link closes it. From 1280 the bar shows every link.
 */
export function MobileMenuPanel({ id, links, isOpen, onClose }: MobileMenuPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus({ isOpen, panelRef, initialFocusRef: closeRef, onClose });
  return (
    <div
      id={id}
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={SITE_COPY.menuTitle}
      className={cn(
        // Fixed: the menu covers the whole window above the page and its bar.
        "fixed inset-0 z-modal flex-col gap-5.5 overflow-y-auto bg-surface px-5 pb-9.5 text-primary md:px-10 xl:hidden",
        isOpen ? "flex" : "hidden",
      )}
    >
      <MenuBar closeRef={closeRef} onClose={onClose} />
      <MenuPages links={links} onClose={onClose} />
      <MenuActions onClose={onClose} />
    </div>
  );
}
