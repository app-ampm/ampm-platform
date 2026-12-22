import { useLocalSearchParams } from "expo-router";

import { NewConversationScreen } from "@/features/chat/new-conversation-screen";

export default function NewConversationRoute() {
  const { hotelId, enquiryId, projectId, subject } = useLocalSearchParams<{
    hotelId?: string;
    enquiryId?: string;
    projectId?: string;
    subject?: string;
  }>();
  return <NewConversationScreen about={{ hotelId, enquiryId, projectId, subject }} />;
}
