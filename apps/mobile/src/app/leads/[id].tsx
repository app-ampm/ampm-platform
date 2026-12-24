import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const LeadDetailScreen = teamScreen("LeadDetailScreen");

export default function LeadRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LeadDetailScreen leadId={id} />;
}
