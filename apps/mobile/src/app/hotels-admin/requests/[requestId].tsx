import { useLocalSearchParams } from "expo-router";

import { RequestReviewScreen } from "@/features/hotel-info-requests/request-review-screen";

export default function RequestReviewRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <RequestReviewScreen requestId={requestId} />;
}
