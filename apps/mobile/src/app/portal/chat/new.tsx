import { useLocalSearchParams } from "expo-router";

import { NewConversationScreen } from "@/features/chat/new-conversation-screen";

export default function NewConversationRoute() {
  const { hotelId, enquiryId } = useLocalSearchParams<{ hotelId?: string; enquiryId?: string }>();
  return <NewConversationScreen about={{ hotelId, enquiryId }} />;
}
