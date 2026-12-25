import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { firstParam } from "@/navigation/params";

const HouseholdFormScreen = teamScreen("HouseholdFormScreen");

export default function NewHouseholdRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <HouseholdFormScreen weddingId={firstParam(wedding)} />;
}
