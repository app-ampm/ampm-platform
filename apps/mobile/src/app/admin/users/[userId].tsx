import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const StaffUserDetailScreen = teamScreen("StaffUserDetailScreen");

export default function StaffUserRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <StaffUserDetailScreen userId={userId} />;
}
