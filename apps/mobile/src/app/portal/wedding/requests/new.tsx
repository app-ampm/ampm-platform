import { useLocalSearchParams } from "expo-router";

import { requestType } from "@ampm/core";

import { clientScreen } from "@/areas/client";

const NewRequestPage = clientScreen("NewRequestPage");

export default function PortalNewRequestRoute() {
  const params = useLocalSearchParams<{ wedding?: string; function?: string; kind?: string }>();
  const about = {
    weddingId: params.wedding,
    functionId: params.function,
    // An address typed by hand may say anything.
    kind: requestType.safeParse(params.kind).data,
  };
  return <NewRequestPage about={about} />;
}
