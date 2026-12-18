import { useState } from "react";

import type { ReferenceServiceType } from "@ampm/core";
import { Card, ListItem, Stack, StatusChip, Text } from "@ampm/ui";

import { activeChip, chargeLabel, SERVICE_CATEGORY_LABEL } from "./reference-data.format";
import { ServiceTypeSheet } from "./service-type-sheet";

export interface ServiceTypesPanelProps {
  readonly services: readonly ReferenceServiceType[];
  readonly canEdit: boolean;
}

/**
 * The services AMPM sells (TW-93, D-237), each with its category and whether the client pays for it on
 * top of the plan. The Super Admin opens one to rename it, retire it or change what it costs.
 */
export function ServiceTypesPanel({ services, canEdit }: ServiceTypesPanelProps) {
  const [open, setOpen] = useState<ReferenceServiceType | null>(null);
  return (
    <Stack gap={3} testID="service-types-panel">
      <Text tone="muted">
        A chargeable service needs a quote and an agreement before AMPM starts it.
      </Text>
      <Card padding="sm">
        {services.map((service) => {
          const chip = activeChip(service.isActive);
          return (
            <ListItem
              key={service.id}
              title={service.name}
              subtitle={`${SERVICE_CATEGORY_LABEL[service.category]} · ${chargeLabel(service)}`}
              trailing={<StatusChip label={chip.label} tone={chip.tone} size="sm" />}
              showChevron={canEdit}
              onPress={canEdit ? () => setOpen(service) : undefined}
              accessibilityLabel={`${service.name}, ${chargeLabel(service)}, ${chip.label}`}
              testID={`service-type-${service.serviceKey}`}
            />
          );
        })}
      </Card>
      <ServiceTypeSheet service={open} onClose={() => setOpen(null)} />
    </Stack>
  );
}
