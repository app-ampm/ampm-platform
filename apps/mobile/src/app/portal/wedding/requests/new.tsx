import { useLocalSearchParams } from "expo-router";

import { clientRequestTopic, requestType } from "@ampm/core";

import { clientScreen } from "@/areas/client";

const NewRequestPage = clientScreen("NewRequestPage");

export default function PortalNewRequestRoute() {
  const params = useLocalSearchParams<{
    wedding?: string;
    function?: string;
    topic?: string;
    kind?: string;
  }>();
  const about = {
    weddingId: params.wedding,
    functionId: params.function,
    // An address typed by hand may say anything.
    topic: clientRequestTopic.safeParse(params.topic).data,
    kind: requestType.safeParse(params.kind).data,
  };
  return <NewRequestPage about={about} />;
}
