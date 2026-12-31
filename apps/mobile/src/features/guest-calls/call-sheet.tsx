import { Sheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { HomeCall } from "./home-call";

export interface CallSheetProps {
  readonly projectId: string;
  /** The home being called; null keeps the sheet closed. */
  readonly home: { readonly id: string; readonly name: string } | null;
  readonly onClose: () => void;
}

/**
 * One home on the phone, over the household's page (TW-51). The homes to call have the same call on a card beside them.
 *
 *   <CallSheet projectId={projectId} home={calling} onClose={() => setCalling(null)} />
 */
export function CallSheet({ projectId, home, onClose }: CallSheetProps) {
  // The name stays while the sheet goes.
  const shown = useLast(home);
  return (
    <Sheet open={home !== null} onClose={onClose} title={shown?.name ?? ""} testID="call-sheet">
      {home ? (
        <HomeCall
          key={home.id}
          projectId={projectId}
          householdId={home.id}
          saveLabel="Save"
          onSaved={onClose}
        />
      ) : null}
    </Sheet>
  );
}
