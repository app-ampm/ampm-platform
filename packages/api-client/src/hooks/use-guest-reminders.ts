import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guestReminders, type GuestReminders, type GuestRemindersInput } from "@ampm/core";

import { useApiClient } from "../provider";
import { guestSendingKey } from "./guest-message-keys";
import { WEDDINGS_PATH } from "./wedding-keys";

/* The reminders that go to a wedding's guests by themselves (TW-41, D-375). */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-reminders`;
const keyOf = (projectId: string) => [...guestSendingKey(projectId), "reminders"] as const;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

/** Which reminder goes, how often, and to how many homes next. */
export function useGuestReminders(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestReminders>({
    queryKey: keyOf(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), guestReminders, signal),
    enabled,
  });
}

/** Switches them on with a reminder the family said yes to, changes which goes, or switches them off with none. */
export function useSetGuestReminders(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<GuestReminders, Error, GuestRemindersInput>({
    mutationFn: (body) =>
      api.request(pathOf(projectId), { method: "PUT", body, schema: guestReminders }),
    onSuccess: (reminders) => void queryClient.setQueryData(keyOf(projectId), reminders),
    onError: () => void queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
  });
}
