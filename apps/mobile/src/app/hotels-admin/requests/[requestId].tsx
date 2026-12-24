import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const RequestReviewScreen = teamScreen("RequestReviewScreen");

export default function RequestReviewRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <RequestReviewScreen requestId={requestId} />;
}
