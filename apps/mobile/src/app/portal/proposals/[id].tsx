import { useLocalSearchParams } from "expo-router";

import { ProposalScreen } from "@/features/consultancy/proposal-screen";

export default function ProposalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProposalScreen proposalId={id} />;
}
