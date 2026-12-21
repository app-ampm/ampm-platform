import { useState } from "react";

import type { ReferenceServiceType } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ListChip } from "./list-chip";
import { chargeLabel, choiceSummary, RETIRED_NOTE } from "./reference-data.format";
import { ServiceTypeSheet } from "./service-type-sheet";

export interface ServiceTypesPanelProps {
  readonly services: readonly ReferenceServiceType[];
  readonly canEdit: boolean;
}

interface ServiceGroupProps {
  readonly title: string;
  readonly services: readonly ReferenceServiceType[];
  readonly onOpen: ((service: ReferenceServiceType) => void) | undefined;
}

function ServiceGroup({ title, services, onOpen }: ServiceGroupProps) {
  if (services.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text weight="bold" className="text-md">
        {title}
      </Text>
      <Row gap={2} wrap>
        {services.map((service) => (
          <ListChip
            key={service.id}
            label={service.name}
            isRetired={!service.isActive}
            onPress={onOpen ? () => onOpen(service) : undefined}
            accessibilityLabel={choiceSummary(service.name, service.isActive, chargeLabel(service))}
            testID={`service-type-${service.serviceKey}`}
          />
        ))}
      </Row>
    </Stack>
  );
}

/**
 * The services AMPM offers (Admin-Lists, TW-93, D-237), as pills: those a client's plan includes, and
 * those they pay for on top of it. The Super Admin opens one to rename it, stop offering it or move it to
 * the other group.
 *
 *   <ServiceTypesPanel services={view.serviceTypes} canEdit={canEdit} />
 */
export function ServiceTypesPanel({ services, canEdit }: ServiceTypesPanelProps) {
  const [open, setOpen] = useState<ReferenceServiceType | null>(null);
  const onOpen = canEdit ? setOpen : undefined;
  return (
    <Panel title="What we do for clients" testID="service-types-panel">
      <Text tone="muted">Used in enquiries and in agreements</Text>
      <Stack gap={3.5} className="pt-1">
        <ServiceGroup
          title="In the plan"
          services={services.filter((service) => !service.chargeable)}
          onOpen={onOpen}
        />
        <ServiceGroup
          title="Paid for on top of it"
          services={services.filter((service) => service.chargeable)}
          onOpen={onOpen}
        />
      </Stack>
      {services.some((service) => !service.isActive) ? (
        <Text tone="muted" className="text-md">
          {RETIRED_NOTE}
        </Text>
      ) : null}
      <ServiceTypeSheet service={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}
