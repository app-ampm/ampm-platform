import { useMutation } from "@tanstack/react-query";
import { demoContactResponse, type DemoContactRequest, type DemoContactResponse } from "@ampm/core";

import { useApiClient } from "../provider";

/**
 * "Talk to AMPM" from the demo (`POST /crm/demo/contact`, demo prospects only; DM-01, D-206): a call
 * request or a question, which lands with the prospect's Sales contact. A `rate_limited` error means
 * the prospect has asked a lot within the hour.
 *
 *   contact.mutate({ kind: "call", preferredTime: "Weekday evenings" });
 */
export function useDemoContact() {
  const api = useApiClient();
  return useMutation<DemoContactResponse, Error, DemoContactRequest>({
    mutationFn: (body) =>
      api.request("/crm/demo/contact", { method: "POST", body, schema: demoContactResponse }),
  });
}
