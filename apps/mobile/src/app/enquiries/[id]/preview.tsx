import { useLocalSearchParams } from "expo-router";

import { EnquiryClientPreviewScreen } from "@/features/consultancy-admin/enquiry-client-preview-screen";

export default function EnquiryClientPreviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EnquiryClientPreviewScreen enquiryId={id} />;
}
