import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const ProposalAcceptScreen = clientScreen("ProposalAcceptScreen");

export default function ProposalAcceptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProposalAcceptScreen proposalId={id} />;
}
