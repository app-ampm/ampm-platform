import { ConnectionsSystem, type ConnectionsSystemProps } from "./connections-system";
import { GitHubSystem } from "./github-system";
import { LiveSystem } from "./live-system";
import { PhonesSystem } from "./phones-system";
import type { System } from "./systems";

export interface OpenSystemProps extends Omit<ConnectionsSystemProps, "isError"> {
  readonly system: System;
  /** What couldn't be read of the two that are asked for apart. */
  readonly failed: { readonly phones: boolean; readonly keys: boolean };
}

/** The panel of the system that is open. */
export function OpenSystem({ system, failed, onKeys, ...rest }: OpenSystemProps) {
  if (system === "live") return <LiveSystem {...rest} />;
  if (system === "github") return <GitHubSystem {...rest} />;
  if (system === "phones") {
    return <PhonesSystem {...rest} isError={failed.phones} onKeys={onKeys} />;
  }
  return <ConnectionsSystem {...rest} isError={failed.keys} onKeys={onKeys} />;
}
