import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const ProposalScreen = clientScreen("ProposalScreen");

export default function ProposalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProposalScreen proposalId={id} />;
}
