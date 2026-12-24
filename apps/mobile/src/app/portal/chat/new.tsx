import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const NewConversationScreen = clientScreen("NewConversationScreen");

export default function NewConversationRoute() {
  const { hotelId, enquiryId, projectId } = useLocalSearchParams<{
    hotelId?: string;
    enquiryId?: string;
    projectId?: string;
  }>();
  return <NewConversationScreen about={{ hotelId, enquiryId, projectId }} />;
}
