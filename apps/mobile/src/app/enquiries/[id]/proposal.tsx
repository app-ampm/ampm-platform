import { useLocalSearchParams } from "expo-router";

import { ProposalEditorScreen } from "@/features/consultancy-admin/proposal-editor-screen";

export default function ProposalEditorRoute() {
  const { id, version } = useLocalSearchParams<{ id: string; version?: string }>();
  return <ProposalEditorScreen enquiryId={id} proposalId={version || undefined} />;
}
