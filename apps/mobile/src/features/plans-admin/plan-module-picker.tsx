import { View } from "react-native";

import {
  entitlementModuleLabel as moduleLabel,
  type EntitlementModule,
  type PlanModuleView,
} from "@ampm/core";
import { SegmentedControl, Stack, Text } from "@ampm/ui";

import { withModule } from "./plan-admin.form";
import { PLAN_MODULES } from "./plan-admin.format";

const ACCESS_OPTIONS = [
  { value: "none", label: "No" },
  { value: "read", label: "To read" },
  { value: "full", label: "Yes" },
] as const;

function accessOf(modules: readonly PlanModuleView[], key: EntitlementModule): string {
  return modules.find((item) => item.moduleKey === key)?.accessLevel ?? "none";
}

function levelOf(value: string): PlanModuleView["accessLevel"] | null {
  if (value === "read" || value === "full") return value;
  return null;
}

export interface PlanModulePickerProps {
  readonly modules: readonly PlanModuleView[];
  readonly onChange: (modules: PlanModuleView[]) => void;
}

/**
 * What the plan opens: each part not at all, to read, or in full (field-matrix `plan_modules`). A plan
 * needs at least one before it can go on sale.
 *
 *   <PlanModulePicker modules={draft.modules} onChange={setModules} />
 */
export function PlanModulePicker({ modules, onChange }: PlanModulePickerProps) {
  return (
    <Stack gap={3}>
      <Text variant="label">What it opens</Text>
      {PLAN_MODULES.map((key) => (
        <View key={key} className="flex-row items-center justify-between gap-3">
          <Text weight="bold" className="min-w-0 flex-1">
            {moduleLabel(key)}
          </Text>
          <SegmentedControl
            size="sm"
            options={ACCESS_OPTIONS}
            value={accessOf(modules, key)}
            onChange={(value) => onChange(withModule(modules, key, levelOf(value)))}
            accessibilityLabel={`${moduleLabel(key)} in this plan`}
            testID={`plan-module-${key}`}
          />
        </View>
      ))}
    </Stack>
  );
}
