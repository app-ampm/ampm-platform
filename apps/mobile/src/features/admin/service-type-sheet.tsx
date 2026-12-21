import { useEffect, useState } from "react";

import { useUpdateServiceType } from "@ampm/api-client";
import type { ReferenceServiceType, ServiceTypeUpdateRequest } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, Toggle, useToast } from "@ampm/ui";

import { SERVICE_CATEGORY_LABEL } from "./reference-data.format";

export interface ServiceTypeSheetProps {
  /** The service being changed; null closes the sheet. */
  readonly service: ReferenceServiceType | null;
  readonly onClose: () => void;
}

interface ServiceDraft {
  readonly name: string;
  readonly isActive: boolean;
  readonly chargeable: boolean;
}

/** Only what changed, so an untouched switch never rewrites the configuration. */
export function serviceChanges(
  service: ReferenceServiceType,
  draft: ServiceDraft,
): ServiceTypeUpdateRequest | null {
  const name = draft.name.trim();
  const body: ServiceTypeUpdateRequest = {
    ...(name !== service.name ? { name } : {}),
    ...(draft.isActive !== service.isActive ? { isActive: draft.isActive } : {}),
    ...(draft.chargeable !== service.chargeable ? { chargeable: draft.chargeable } : {}),
  };
  return Object.keys(body).length === 0 ? null : body;
}

function useServiceForm({ service, onClose }: ServiceTypeSheetProps) {
  const toast = useToast();
  const update = useUpdateServiceType();
  const [draft, setDraft] = useState<ServiceDraft>({ name: "", isActive: true, chargeable: false });
  useEffect(() => {
    if (service)
      setDraft({ name: service.name, isActive: service.isActive, chargeable: service.chargeable });
  }, [service]);
  const nameTrimmed = draft.name.trim();
  const error =
    nameTrimmed.length < 2 || nameTrimmed.length > 80
      ? "Give it a name of 2 to 80 characters"
      : undefined;
  const submit = (): void => {
    if (!service || update.isPending || error) return;
    const body = serviceChanges(service, draft);
    if (!body) return onClose();
    update.mutate(
      { id: service.id, body },
      {
        onSuccess: (saved) => {
          toast.show({ title: `${saved.name} saved`, tone: "success" });
          onClose();
        },
        onError: () =>
          toast.show({
            title: "We couldn’t save it",
            tone: "danger",
          }),
      },
    );
  };
  const patch = (next: Partial<ServiceDraft>): void => setDraft((prev) => ({ ...prev, ...next }));
  return { draft, patch, error, submit, pending: update.isPending };
}

interface ServiceFieldsProps {
  readonly service: ReferenceServiceType | null;
  readonly form: ReturnType<typeof useServiceForm>;
}

function ServiceFields({ service, form }: ServiceFieldsProps) {
  return (
    <Stack gap={4}>
      {service ? <Text tone="muted">{SERVICE_CATEGORY_LABEL[service.category]}</Text> : null}
      <Input
        label="Name"
        required
        value={form.draft.name}
        onChangeText={(name) => form.patch({ name })}
        errorText={form.error}
        testID="service-type-name"
      />
      <Toggle
        label="People can pick it"
        description="Turned off, nobody can ask for it or put it in an agreement"
        value={form.draft.isActive}
        onValueChange={(isActive) => form.patch({ isActive })}
        testID="service-type-active"
      />
      <Toggle
        label="Paid for on top of the plan"
        description={
          service?.canBeChargeable === false
            ? "AMPM can’t take a price for this one yet"
            : "The client says yes to a price and an agreement before you start"
        }
        value={form.draft.chargeable}
        onValueChange={(chargeable) => form.patch({ chargeable })}
        disabled={service?.canBeChargeable === false}
        testID="service-type-chargeable"
      />
    </Stack>
  );
}

/**
 * Rename a service, stop offering it, and say whether it costs extra (TW-93, D-237).
 * The chargeable switch writes the `consultancy.chargeable_services` configuration the enquiry form
 * reads; a service the platform has no key for cannot be marked.
 */
export function ServiceTypeSheet(props: ServiceTypeSheetProps) {
  const { service } = props;
  const form = useServiceForm(props);
  return (
    <Sheet
      open={service !== null}
      onClose={props.onClose}
      title={service?.name ?? "Service"}
      testID="service-type-sheet"
      footer={
        <Button fullWidth loading={form.pending} onPress={form.submit} testID="service-type-save">
          Save
        </Button>
      }
    >
      <ServiceFields service={service} form={form} />
    </Sheet>
  );
}
