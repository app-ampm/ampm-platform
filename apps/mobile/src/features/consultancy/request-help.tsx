import { useState } from "react";
import { View } from "react-native";

import { useAssistanceServices } from "@ampm/api-client";
import { Button, Checkbox, cn, Grid, Input, QueryErrorState, Skeleton, Text } from "@ampm/ui";

import { saysMore, serviceNote } from "./assistance-request.form";
import type { RequestFormProps } from "./request-form.types";
import { RequestPart } from "./request-part";

const COLUMNS = { base: 1, md: 2, lg: 2 } as const;

/** The hotel-assistance services, each to tick, saying whether the plan includes it (U-3). */
function ServiceChoices({ form }: RequestFormProps) {
  const services = useAssistanceServices();
  if (services.isPending) return <Skeleton className="h-48 w-full" />;
  if (services.isError)
    return <QueryErrorState error={services.error} onRetry={() => void services.refetch()} />;
  return (
    <View className="gap-3.5">
      <Grid columns={COLUMNS} gap={0}>
        {services.data.items.map((service, index) => (
          <Checkbox
            key={service.key}
            checked={form.state.services.includes(service.key)}
            onCheckedChange={() => form.toggleService(service.key)}
            label={service.name}
            description={serviceNote(service)}
            className={cn("border-t border-subtle py-1", index % 2 === 0 ? "md:mr-5" : "md:ml-5")}
            testID={`request-service-${service.key}`}
          />
        ))}
      </Grid>
      <Text className="text-sm">We agree any fee with you before we start.</Text>
    </View>
  );
}

/** The other functions, the budget as a whole-rupee range, and how to reach the couple. */
function OptionalFields({ form: { draft, update, errors } }: RequestFormProps) {
  return (
    <Grid columns={COLUMNS} gap={4}>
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

/** Anything the hotels should answer, and, once it is asked for, a budget and what no chip covers. */
function QuestionPart({ form }: RequestFormProps) {
  const [isOpen, setIsOpen] = useState(() => saysMore(form.state));
  return (
    <RequestPart title="Anything to ask them?" testID="request-questions">
      <Input
        label="Your question for the hotels"
        value={form.draft.notes}
        onChangeText={(value) => form.update("notes", value)}
        placeholder="e.g. Two guests use wheelchairs. Can they reach the lawn without steps?"
        multiline
        maxLength={4000}
        testID="request-question"
      />
      {isOpen ? (
        <OptionalFields form={form} />
      ) : (
        <Button
          variant="link"
          size="sm"
          icon="plus"
          onPress={() => setIsOpen(true)}
          className="self-start"
          testID="request-more"
        >
          Add a budget or another function
        </Button>
      )}
    </RequestPart>
  );
}

/**
 * What the client wants AMPM to do and to ask (AAsk): the services, a question, and, folded away until it is asked
 * for, a budget and other functions. Never a fee: a chargeable service says so, and an agreement confirms it later
 * (CP-09, AC-05.7).
 */
export function RequestHelp({ form }: RequestFormProps) {
  return (
    <>
      <RequestPart title="What should we do?" testID="request-services">
        <ServiceChoices form={form} />
      </RequestPart>
      <QuestionPart form={form} />
    </>
  );
}
