import { useGiveRequest, useRequestPeople } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";

import { GiveSheet } from "@/components/give-sheet";

export interface GiveRequestSheetProps {
  readonly request: StaffClientRequestDetail;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Give a family's request to somebody else who can answer it (D-321). One nobody had is being checked from then.
 *
 *   <GiveRequestSheet request={request} open={isGiving} onClose={close} />
 */
export function GiveRequestSheet({ request, open, onClose }: GiveRequestSheetProps) {
  const give = useGiveRequest(request.id);
  const people = useRequestPeople(request.id, { enabled: open });
  return (
    <GiveSheet
      open={open}
      onClose={onClose}
      people={people}
      give={give}
      words="They look after it from then on, and we tell them. Leave them a note if it helps."
      nobody="Nobody else can answer this one. Add someone to the wedding’s team first."
      testID="request-give"
    />
  );
}
