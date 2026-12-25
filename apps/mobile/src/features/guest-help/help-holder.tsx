import { useState } from "react";

import { useGiveGuestHelp, useGuestHelpPeople, useMe } from "@ampm/api-client";
import type { GuestHelpItem } from "@ampm/core";
import { Button } from "@ampm/ui";

import { GiveSheet } from "@/components/give-sheet";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface HelpHolderProps {
  readonly projectId: string;
  readonly item: GuestHelpItem;
}

/**
 * Taking one that waits, and giving it to somebody else (D-370). It says who looks after it, and stops nobody.
 *
 *   {canAnswer ? <HelpHolder projectId={projectId} item={item} /> : null}
 */
export function HelpHolder({ projectId, item }: HelpHolderProps) {
  const [isGiving, setIsGiving] = useState(false);
  const readerId = useMe().data?.principal.userId ?? "";
  const give = useGiveGuestHelp(projectId, item.id);
  const people = useGuestHelpPeople(projectId, { enabled: isGiving });
  const change = useSheetChange(() => undefined);
  const others = people.data?.items.filter(({ id }) => id !== item.takenBy?.id && id !== readerId);
  const take = (): void => {
    if (!give.isPending)
      change(give, readerId, () => ({ title: "It’s yours now", tone: "success" }));
  };
  return (
    <>
      {item.takenBy?.id === readerId ? null : (
        <Button
          variant="secondary"
          size="sm"
          loading={give.isPending}
          onPress={take}
          testID="help-take"
        >
          {item.takenBy ? "Take it over" : "Take it"}
        </Button>
      )}
      <Button variant="secondary" size="sm" onPress={() => setIsGiving(true)} testID="help-give">
        Give it to someone
      </Button>
      <GiveSheet
        open={isGiving}
        onClose={() => setIsGiving(false)}
        people={{ ...people, data: others && { items: others } }}
        give={give}
        words="They look after it from then on, and we tell them."
        nobody="Nobody else answers this wedding’s guests. Add someone to the wedding’s team first."
        testID="help-give"
      />
    </>
  );
}
