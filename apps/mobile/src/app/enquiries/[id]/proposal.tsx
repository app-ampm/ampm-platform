import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const ProposalEditorScreen = teamScreen("ProposalEditorScreen");

export default function ProposalEditorRoute() {
  const { id, version } = useLocalSearchParams<{ id: string; version?: string }>();
  return <ProposalEditorScreen enquiryId={id} proposalId={version || undefined} />;
}
