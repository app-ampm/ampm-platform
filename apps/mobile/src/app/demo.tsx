import { useLocalSearchParams } from "expo-router";

import { DemoArrivalScreen } from "@/areas/shared";
import { useLinkToken } from "@/features/auth/use-link-token";

/** `/demo#token=…`, where the website sends somebody whose code just opened the demo (D-442). Reachable signed out. */
export default function DemoRoute() {
  const token = useLinkToken(useLocalSearchParams<{ token?: string | string[] }>().token);
  return <DemoArrivalScreen entry={token} />;
}
