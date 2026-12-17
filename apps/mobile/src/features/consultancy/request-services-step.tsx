import { useAssistanceServices } from "@ampm/api-client";
import { Checkbox, QueryErrorState, Skeleton, Stack, Text } from "@ampm/ui";

import { serviceNote } from "./assistance-request.form";
import { ContactFields } from "./new-request-form";
import type { AssistanceWizard } from "./use-assistance-request";

/** The hotel-assistance services, each a checkbox saying whether the plan includes it (U-3). */
function ServiceChoices({ wizard }: { readonly wizard: AssistanceWizard }) {
  const services = useAssistanceServices();
  if (services.isPending) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (services.isError) {
    return <QueryErrorState error={services.error} onRetry={() => void services.refetch()} />;
  }
  const none = wizard.state.services.length === 0;
  return (
    <Stack gap={3}>
      {services.data.items.map((service) => (
        <Checkbox
          key={service.key}
          checked={wizard.state.services.includes(service.key)}
          onCheckedChange={() => wizard.toggleService(service.key)}
          label={service.name}
          description={serviceNote(service)}
          testID={`request-service-${service.key}`}
        />
      ))}
      <Text variant="caption" tone={none ? "body" : "muted"}>
        {none
          ? "Choose at least one thing AMPM can help with."
          : "AMPM will confirm any fee with you before starting."}
      </Text>
    </Stack>
  );
}

/**
 * CP-07 step 3 (W5 slice 5c): what the client needs of AMPM, how to reach them and anything else.
 * Never a fee: a chargeable service says so, and an agreement confirms it later (CP-09, AC-05.7).
 */
export function RequestServicesStep({ wizard }: { readonly wizard: AssistanceWizard }) {
  return (
    <Stack gap={4}>
      <ServiceChoices wizard={wizard} />
      <ContactFields form={wizard} />
    </Stack>
  );
}
