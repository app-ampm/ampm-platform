import { staffPolicyPrincipal, useMe } from "@ampm/api-client";
import { canSuspendClientAccount } from "@ampm/policy";

/**
 * Whether the signed-in staff member may pause a client's account and open it again: the decision the
 * server makes (`canSuspendClientAccount`: the Super Admin and Finance, D-215). False until `/me` answers.
 *
 *   const canPause = useCanPauseAccount();
 */
export function useCanPauseAccount(): boolean {
  const me = useMe();
  const principal = me.data ? staffPolicyPrincipal(me.data) : null;
  return principal ? canSuspendClientAccount(principal) : false;
}
