import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import type { AssistanceRequestAddress } from "@/features/consultancy/assistance-request-from-address";

const AssistanceRequestFromAddress = clientScreen("AssistanceRequestFromAddress");

/** CP-07: `?hotelId=` (one hotel), `?hotelIds=a,b` (the compare table), `?destinationId=` (help me choose), `?draftId=` (finish a draft). */
export default function NewRequestRoute() {
  const address = useLocalSearchParams<AssistanceRequestAddress>();
  return <AssistanceRequestFromAddress address={address} />;
}
