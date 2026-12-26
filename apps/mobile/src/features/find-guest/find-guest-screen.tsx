import type { ReactNode } from "react";

import { Screen } from "@ampm/ui";

import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { FindGuestBody } from "./find-guest-body";

export interface FindGuestScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-50, any guest of a wedding at once (board Team-FindGuest, D-391): by name, by family or by number, with their room, their
 * journey, their food and whom to ring. Checking in at a function comes with the day itself (Phase 4).
 *
 *   <FindGuestScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function FindGuestScreen({ weddingId, tabBar }: FindGuestScreenProps) {
  const weddings = useGuestWeddings();
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Find a guest"
          {...{ weddings, projectId }}
          standing={undefined}
          onWedding={choose}
        />
      }
    >
      <FindGuestBody
        {...{ projectId, unread }}
        wedding={weddings.items.find(({ id }) => id === projectId)}
      />
    </Screen>
  );
}
