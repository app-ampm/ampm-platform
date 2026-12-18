import { useLocalSearchParams } from "expo-router";

import { ResetPasswordScreen } from "@/features/auth/reset-password-screen";
import { useLinkToken } from "@/features/auth/use-link-token";

/** `/reset-password#token=…` (`?token=…` before D-232), the link in the password-reset email (D-142). Reachable signed out. */
export default function ResetPasswordRoute() {
  const token = useLinkToken(useLocalSearchParams<{ token?: string | string[] }>().token);
  return <ResetPasswordScreen token={token} />;
}
