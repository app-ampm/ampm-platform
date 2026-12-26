import { useState, type ReactNode } from "react";

import type { FoundGuest } from "@ampm/core";
import { EmptyState, Screen } from "@ampm/ui";

import { SettingsHeader } from "@/features/admin/settings-header";
import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";

import { EraseGuestConfirm } from "./erase-guest-confirm";
import { FoundGuests } from "./found-guests";
import { GuestDataSheet } from "./guest-data-sheet";

/** The guest who was chosen and the one sheet that is open for them. */
function useChosenGuest() {
  const [guest, setGuest] = useState<FoundGuest | null>(null);
  const [isErasing, setErasing] = useState(false);
  const choose = (next: FoundGuest | null): void => {
    setGuest(next);
    setErasing(false);
  };
  return {
    shown: isErasing ? null : guest,
    erasing: isErasing ? guest : null,
    choose,
    askToErase: () => setErasing(true),
    back: () => setErasing(false),
  };
}

export interface GuestDataScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Guests' details (AC-27.2, D-394), for a Super Admin: a guest of any wedding asks what AMPM holds of them. Find them,
 * hand them all of it as a file, or erase them for good. The server is the gate (`closure.guest_data_requests`).
 *
 *   <GuestDataScreen tabBar={<AppTabBar />} />
 */
export function GuestDataScreen({ tabBar }: GuestDataScreenProps) {
  const [words, setWords] = useState("");
  const { isOff } = useGuestPermissions();
  const chosen = useChosenGuest();
  const search = {
    label: "Name, number or email",
    ...{ words, onSearch: setWords, isWholePage: true, testID: "guest-data-search" },
  };
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Guests’ details"
          subtitle="When a guest asks what we hold of them, or asks us to erase it"
          search={isOff ? undefined : search}
        />
      }
    >
      {isOff ? (
        <EmptyState {...GUESTS_OFF} testID="guests-off" />
      ) : (
        <FoundGuests words={words} onOpen={chosen.choose} />
      )}
      <GuestDataSheet
        guest={chosen.shown}
        onClose={() => chosen.choose(null)}
        onErase={chosen.askToErase}
      />
      <EraseGuestConfirm
        guest={chosen.erasing}
        onClose={chosen.back}
        onErased={() => chosen.choose(null)}
      />
    </Screen>
  );
}
