import { useLocalSearchParams } from "expo-router";

import { hotelIdsFrom, initialTarget } from "@/features/consultancy/assistance-request.form";
import { AssistanceRequestScreen } from "@/features/consultancy/assistance-request-screen";

/** CP-07: `?hotelId=` (one hotel), `?hotelIds=a,b` (the compare table), `?destinationId=` (help me choose), `?draftId=` (finish a draft). */
export default function NewRequestRoute() {
  const params = useLocalSearchParams<{
    hotelId?: string;
    hotelIds?: string;
    destinationId?: string;
    draftId?: string;
  }>();
  const hotelIds = hotelIdsFrom(params.hotelIds, params.hotelId);
  return (
    <AssistanceRequestScreen
      start={{ target: initialTarget(hotelIds, params.destinationId), draftId: params.draftId }}
    />
  );
}
