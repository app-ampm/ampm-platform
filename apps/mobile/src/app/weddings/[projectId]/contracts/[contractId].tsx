import { useLocalSearchParams } from "expo-router";

import { ContractScreen } from "@/features/wedding-contracts/contract-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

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
