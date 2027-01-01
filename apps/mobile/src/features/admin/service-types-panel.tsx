import { useState } from "react";

import type { ReferenceServiceType } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ChoiceRows } from "./choice-rows";
import { chargeLabel, choiceSummary } from "./reference-data.format";
import { ServiceTypeSheet } from "./service-type-sheet";

export interface ServiceTypesPanelProps {
  readonly services: readonly ReferenceServiceType[];
  readonly canEdit: boolean;
}

/**
 * The services AMPM offers (ALists, TW-93, D-237), each with whether a client's plan includes it or they pay for it on
 * top. The Super Admin opens one to rename it, stop offering it or change that.
 *
 *   <ServiceTypesPanel services={view.serviceTypes} canEdit={canEdit} />
 */
export function ServiceTypesPanel({ services, canEdit }: ServiceTypesPanelProps) {
  const [open, setOpen] = useState<ReferenceServiceType | null>(null);
  return (
    <Panel title="What we do for clients" testID="service-types-panel">
      <Text className="text-md">Used in enquiries and in agreements.</Text>
      <ChoiceRows
        rows={services.map((service) => ({
          id: service.id,
          name: service.name,
          detail: chargeLabel(service),
          isRetired: !service.isActive,
          spoken: choiceSummary(service.name, service.isActive, chargeLabel(service)),
          testID: `service-type-${service.serviceKey}`,
        }))}
        onOpen={
          canEdit ? (id) => setOpen(services.find((each) => each.id === id) ?? null) : undefined
        }
      />
      <ServiceTypeSheet service={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}
