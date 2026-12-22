import { useState } from "react";

import { useAssistanceServices } from "@ampm/api-client";
import {
  Button,
  Card,
  Checkbox,
  Grid,
  Input,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { saysMore, serviceNote } from "./assistance-request.form";
import type { RequestFormProps } from "./request-wedding-card";

/** The hotel-assistance services, each a checkbox saying whether the plan includes it (U-3). */
function ServiceChoices({ form }: RequestFormProps) {
  const services = useAssistanceServices();
  if (services.isPending) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (services.isError)
    return <QueryErrorState error={services.error} onRetry={() => void services.refetch()} />;
  return (
    <Stack gap={3}>
      <Text weight="extrabold" accessibilityRole="header" className="text-md md:text-base">
        What should we do for you?
      </Text>
      <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={3}>
        {services.data.items.map((service) => (
          <Checkbox
            key={service.key}
            checked={form.state.services.includes(service.key)}
            onCheckedChange={() => form.toggleService(service.key)}
            label={service.name}
            description={serviceNote(service)}
            testID={`request-service-${service.key}`}
          />
        ))}
      </Grid>
      <Text variant="bodySmall" tone="muted">
        AMPM will confirm any fee with you before starting.
      </Text>
    </Stack>
  );
}

/** The other functions, the budget as a whole-rupee range, and how to reach the couple. */
function OptionalFields({ form: { draft, update, errors } }: RequestFormProps) {
  return (
    <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={4}>
      <Input
        label="Budget from (₹)"
        value={draft.budgetMin}
        onChangeText={(value) => update("budgetMin", value)}
        placeholder="e.g. 500000"
        keyboardType="number-pad"
        maxLength={12}
        errorText={errors.budgetMin}
      />
      <Input
        label="Budget to (₹)"
        value={draft.budgetMax}
        onChangeText={(value) => update("budgetMax", value)}
        placeholder="e.g. 800000"
        keyboardType="number-pad"
        maxLength={12}
        errorText={errors.budgetMax}
      />
      <Input
        label="Other functions"
        value={draft.functions}
        onChangeText={(value) => update("functions", value)}
        placeholder="e.g. welcome dinner, reception"
        maxLength={1900}
      />
      <Input
        label="Best way to reach you"
        value={draft.contactPreference}
        onChangeText={(value) => update("contactPreference", value)}
        placeholder="e.g. WhatsApp, after 6 in the evening"
        maxLength={255}
      />
    </Grid>
  );
}

/**
 * What a request may say beyond the dates and the party: the services wanted, a budget, other functions
 * and how to reach the couple. Folded away until it is asked for, and open when a saved draft uses it.
 * Never a fee: a chargeable service says so, and an agreement confirms it later (CP-09, AC-05.7).
 */
export function RequestMoreCard({ form }: RequestFormProps) {
  const [isOpen, setIsOpen] = useState(() => saysMore(form.state));
  // Nothing may be sent without a service, so the choice cannot stay folded away while none is picked.
  if (!isOpen && form.state.services.length > 0)
    return (
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        onPress={() => setIsOpen(true)}
        testID="request-more"
      >
        Add a budget or ask for more help
      </Button>
    );
  return (
    <Card tone="paper" className="gap-5 p-4 md:px-7 md:pb-6 md:pt-5.5" testID="request-more-card">
      <ServiceChoices form={form} />
      <OptionalFields form={form} />
    </Card>
  );
}
