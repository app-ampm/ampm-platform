import { Link, useSignInLayoutMode } from "@ampm/ui";

import { DevAccounts, type DevAccountsProps } from "./dev-accounts";
import { DemoProspectEntry, type DemoProspectEntryProps } from "./demo-prospect-entry";

export type DevSignInShortcutsProps = Omit<DevAccountsProps, "tone" | "columns"> &
  Omit<DemoProspectEntryProps, "tone">;

function GalleryLink() {
  return (
    <Link
      href="/gallery"
      variant="nav"
      accessibilityLabel="Component gallery"
      className="self-center"
    >
      Component gallery
    </Link>
  );
}

/**
 * The development-only ways in after the client's form: the demo prospect, the seeded accounts and the
 * gallery link. Each is a card of its own, quieter than the client form: a step into the paper
 * sheet on a phone, a night card beside the picture.
 */
export function DevSignInShortcuts(session: DevSignInShortcutsProps) {
  const mode = useSignInLayoutMode();
  const tone = mode === "phone" ? "flat" : "night";
  return (
    <>
      <DemoProspectEntry {...session} tone={tone} />
      <DevAccounts {...session} tone={tone} columns={mode === "phone" ? 1 : 2} />
      <GalleryLink />
    </>
  );
}
