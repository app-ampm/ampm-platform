import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ContractScreen = teamScreen("ContractScreen");

export default function WeddingContractRoute() {
  const { projectId, contractId } = useLocalSearchParams<{
    projectId: string;
    contractId: string;
  }>();
  // Another contract is another page: a sheet open on the last one never carries over to it.
  return (
    <ContractScreen
      key={contractId}
      projectId={projectId}
      contractId={contractId}
      tabBar={<AppTabBar />}
    />
  );
}
