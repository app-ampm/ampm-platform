import { View } from "react-native";

import type { VendorClientView } from "@ampm/core";
import { Card, PhotoPlaceholder, Stack, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { middleCopy } from "@/components/middle-copy";

import { vendorScene } from "./vendors.format";

const PICTURE = "h-48 w-full";

/** "Photography, Videography. Based in Udaipur. Travels across Rajasthan." */
function workLine({ categories, baseCity, serviceArea }: VendorClientView): string {
  return [
    categories.join(", "),
    baseCity ? `Based in ${baseCity}` : null,
    serviceArea ? `Travels to ${serviceArea}` : null,
  ]
    .filter((part) => part !== null)
    .map((part) => `${part}.`)
    .join(" ");
}

/**
 * A vendor as a family is shown it (Portal-Vendor): the first picture of its work or the drawing of what it does, its
 * name, AMPM's words, and where it works. Built from the client's own model, which holds nothing else.
 *
 *   <VendorClientCard vendor={view} />
 */
export function VendorClientCard({ vendor }: { readonly vendor: VendorClientView }) {
  const { name, categories, description, gallery } = vendor;
  const cover = gallery[0];
  return (
    <Card tone="paper" padding="none" className="overflow-hidden" testID="vendor-client-card">
      {cover ? (
        <MediaImage
          uri={middleCopy(cover)}
          alt={cover.caption ?? `Work by ${name}`}
          radius="none"
          className={PICTURE}
        />
      ) : (
        <PhotoPlaceholder scene={vendorScene(categories[0] ?? "")} className={PICTURE} />
      )}
      <View className="p-6">
        <Stack gap={2}>
          <Text variant="title" aria-level={2}>
            {name}
          </Text>
          {description ? <Text>{description}</Text> : null}
          <Text tone="muted" className="text-md">
            {workLine(vendor)}
          </Text>
        </Stack>
      </View>
    </Card>
  );
}
