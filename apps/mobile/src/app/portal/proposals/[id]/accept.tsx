import { useLocalSearchParams } from "expo-router";

import { ProposalAcceptScreen } from "@/features/consultancy/proposal-accept-screen";

export default function ProposalAcceptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProposalAcceptScreen proposalId={id} />;
}
