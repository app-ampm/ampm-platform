"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { cn, focusRingStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { MobileMenuPanel } from "./mobile-menu-panel";
import { SITE_COPY } from "./site-copy";
import type { SiteNavLink } from "./site-links";

const MENU_ID = "site-menu";

const subscribeNever = () => () => undefined;

/** True in the browser, false on the server and while hydrating, so the markup matches the server's. */
function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

export interface MobileMenuProps {
  /** The site's pages, in the menu's order. */
  readonly links: readonly SiteNavLink[];
}

/**
 * The phone bar's menu button and the full-screen menu it opens. The panel is portalled to <body>,
 * so it covers the page whatever stacking the bar has. Closing it, by its button, Escape or a link, puts
 * focus back on the menu button.
 */
export function MobileMenu({ links }: MobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isClient = useIsClient();
  const close = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={SITE_COPY.openMenu}
        aria-expanded={isOpen}
        aria-controls={MENU_ID}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className={cn(
          "-mr-2.5 flex size-11 cursor-pointer items-center justify-center rounded-full",
          focusRingStyles,
        )}
      >
        <SiteIcon name="menu" className="size-6 text-primary" />
      </button>
      {isClient
        ? createPortal(
            <MobileMenuPanel id={MENU_ID} links={links} isOpen={isOpen} onClose={close} />,
            document.body,
          )
        : null}
    </>
  );
}
