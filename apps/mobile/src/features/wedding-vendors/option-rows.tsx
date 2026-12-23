import type { VendorOptionItem } from "@ampm/core";
import { ListItem } from "@ampm/ui";
import { View } from "react-native";

import { VendorCover } from "@/features/vendors/vendor-cover";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionMarks } from "./option-marks";
import { optionSummary, whatFor } from "./vendor-options.format";

export interface OptionRowsProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
}

/** Vendors of a wedding, each a way to its page: what it is for, where it stands, and what to know of its days. */
export function OptionRows({ projectId, options }: OptionRowsProps) {
  const link = usePageLink();
  const now = new Date();
  return (
    <View accessibilityRole="list">
      {options.map((option, index) => (
        <ListItem
          key={option.id}
          tone="plain"
          leading={
            <VendorCover
              vendor={{ ...option.vendor, primaryCategory: option.category }}
              className="h-13 w-16 rounded-lg"
            />
          }
          title={option.vendor.name}
          titleLines={2}
          subtitle={whatFor(option, now)}
          footer={<OptionMarks option={option} size="sm" />}
          showChevron
          {...link(weddingVendorHref(projectId, option.id))}
          accessibilityLabel={optionSummary(option, now)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`option-${option.id}`}
        />
      ))}
    </View>
  );
}
