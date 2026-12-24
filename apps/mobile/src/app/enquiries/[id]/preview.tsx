import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const EnquiryClientPreviewScreen = teamScreen("EnquiryClientPreviewScreen");

export default function EnquiryClientPreviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EnquiryClientPreviewScreen enquiryId={id} />;
}
