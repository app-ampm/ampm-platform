import { useLeadSources, useMe, useStaffDestinations, useStaffUsers } from "@ampm/api-client";
import type { SelectOption } from "@ampm/ui";

/*
 * The choices the pipeline's filters, bulk assign and the New lead form offer (TW-10, D-234): active
 * staff as owners, the active lead sources, and the destinations. Every role that reads leads may read
 * all three; each list is empty until it loads.
 */

/** The active staff, by name, with their roles under each. */
export function useOwnerOptions(): readonly SelectOption<string>[] {
  const staff = useStaffUsers({ status: "active", limit: 100 });
  return (staff.data?.items ?? []).map((user) => ({
    value: user.id,
    label: user.name,
    description: user.roleNames.join(", ") || undefined,
  }));
}

/** The active lead sources, by name. */
export function useSourceOptions(): readonly SelectOption<string>[] {
  const sources = useLeadSources();
  return (sources.data?.items ?? []).map((source) => ({
    value: source.sourceKey,
    label: source.name,
  }));
}

/** The destinations, by name, with their place under each. */
export function useDestinationOptions(): readonly SelectOption<string>[] {
  const destinations = useStaffDestinations();
  return (destinations.data ?? []).map((destination) => ({
    value: destination.id,
    label: destination.name,
    description: [destination.state, destination.country].filter(Boolean).join(", ") || undefined,
  }));
}

/** The signed-in staff member's user id, once `/me` has answered. */
export function useMyUserId(): string | undefined {
  return useMe().data?.principal.userId;
}
