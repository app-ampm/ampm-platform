"use client";

import Link from "next/link";
import { useRef, type RefObject } from "react";

import { buttonStyles, cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { reachableChannels } from "@/components/contact/contact-channels";

import { ButtonLink } from "./button-link";
import { SITE_COPY } from "./site-copy";
import { CLIENT_SIGN_IN_URL, DEMO_HREF, SITE_NAV_LINKS } from "./site-links";
import { bandGroundStyles } from "./site.styles";
import { useDialogFocus } from "./use-dialog-focus";
import { Wordmark } from "./wordmark";

export interface MobileMenuPanelProps {
  /** The id the menu button's aria-controls names. */
  readonly id: string;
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
    <div className="flex items-center justify-between py-4">
      <Wordmark onNavigate={onClose} />
      <button
        ref={closeRef}
        type="button"
        aria-label={SITE_COPY.closeMenu}
        onClick={onClose}
        className={buttonStyles({ variant: "ink", size: "sm", iconOnly: true })}
      >
        <SiteIcon name="x" className="text-primary" />
      </button>
    </div>
  );
}

/** The five pages in Cormorant Garamond, a line under each and an arrow at its end. */
function MenuPages({ onClose }: { readonly onClose: () => void }) {
  return (
    <nav aria-label={SITE_COPY.mainNav}>
      <ul className="flex flex-col">
        {SITE_NAV_LINKS.map(({ href, label }) => (
          <li key={href} className="border-b-1.5 border-primary/24">
            <Link
              href={href}
              onClick={onClose}
              className={cn(
                textStyles({ variant: "title" }),
                "flex min-h-16.5 items-center justify-between gap-4 rounded-sm",
                focusRingStyles,
              )}
            >
              {label}
              <SiteIcon name="arrow-right" className="size-6" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The demo, client sign-in, and calling or messaging AMPM once there is a number to open. */
function MenuActions({ onClose }: { readonly onClose: () => void }) {
  const direct = reachableChannels().filter(({ key }) => key === "phone" || key === "whatsapp");
  return (
    <div className="flex flex-col gap-3">
      <ButtonLink href={DEMO_HREF} size="xl" fullWidth onClick={onClose}>
        {SITE_COPY.requestDemo}
      </ButtonLink>
      <ButtonLink href={CLIENT_SIGN_IN_URL} variant="secondary" fullWidth>
        {SITE_COPY.clientSignIn}
      </ButtonLink>
      {direct.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5">
          {direct.map(({ key, href, label, icon }) => (
            <ButtonLink key={key} href={href} variant="secondary" icon={icon} fullWidth>
              {label}
            </ButtonLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The phone and tablet menu: the whole screen in haldi. A modal dialog: focus moves in to its close
 * button, Tab stays inside, Escape or any link closes it. Hidden from 1024, where the bar shows every
 * link.
 */
export function MobileMenuPanel({ id, isOpen, onClose }: MobileMenuPanelProps) {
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
        bandGroundStyles({ ground: "haldi" }),
        // Fixed: the menu covers the whole window above the page and its bar.
        "fixed inset-0 z-modal flex-col gap-6.5 overflow-y-auto px-5 pb-10 md:px-10 lg:hidden",
        isOpen ? "flex" : "hidden",
      )}
    >
      <MenuBar closeRef={closeRef} onClose={onClose} />
      <MenuPages onClose={onClose} />
      <MenuActions onClose={onClose} />
    </div>
  );
}
