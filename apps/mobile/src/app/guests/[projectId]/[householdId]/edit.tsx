import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const HouseholdFormScreen = teamScreen("HouseholdFormScreen");

export default function EditHouseholdRoute() {
  const { projectId, householdId } = useLocalSearchParams<{
    projectId: string;
    householdId: string;
  }>();
  // Another household is another form: what was typed for one never shows on the next.
  return <HouseholdFormScreen key={householdId} household={{ projectId, householdId }} />;
}
