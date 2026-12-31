import { useIsChatClient } from "@/navigation/client-chat";

import { StepCard } from "./next-step-card";
import { useAppointment } from "./use-appointment";

/** What AMPM does beyond the hotel, on the home of a client who has asked for no more yet (AHomeSub). */
export function HomePlanningCard() {
  const canChat = useIsChatClient();
  const { isPending, isAppointed } = useAppointment();
  if (!canChat || isPending || isAppointed) return null;
  return (
    <StepCard
      title="Planning with AMPM?"
      body="If we plan your wedding, your designs, guests and budget open here too."
      button="Talk to us about it"
      href="/portal/chat/new"
      testID="home-planning"
    />
  );
}
