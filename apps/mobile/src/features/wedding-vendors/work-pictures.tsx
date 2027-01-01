import { View } from "react-native";

import { useVendorClientView } from "@ampm/api-client";
import type { VendorOptionItem } from "@ampm/core";
import { cn, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { middleCopy } from "@/components/middle-copy";

const SHOWN = 3;

export interface WorkPicturesProps {
  readonly vendor: VendorOptionItem["vendor"];
  /** Under them, where the page doesn’t say whose they are. */
  readonly caption?: string | undefined;
}

/** Up to three pictures of the vendor's work, the first the largest; its cover alone while the others are on their way. */
function Pictures({ vendor, caption: line }: WorkPicturesProps) {
  const { data } = useVendorClientView(vendor.id);
  const gallery = (data?.gallery ?? []).slice(0, SHOWN);
  const pictures =
    gallery.length > 0
      ? gallery.map((photo) => ({ id: photo.id, uri: middleCopy(photo), caption: photo.caption }))
      : [{ id: "cover", uri: vendor.coverUrl, caption: null }];
  return (
    <View>
      <View className="h-64 flex-row gap-2">
        {pictures.map(({ id, uri, caption }, index) => (
          <MediaImage
            key={id}
            uri={uri}
            alt={caption ?? `Work by ${vendor.name}`}
            radius="none"
            className={cn(
              "h-full rounded-xs",
              index === 0 && pictures.length > 1 ? "w-1/2" : "flex-1",
            )}
          />
        ))}
      </View>
      {line ? (
        <Text tone="muted" className="pt-2.5 text-sm">
          {line}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Up to three pictures of a vendor’s work, over what is said of it (AVendors). Nothing until it has one a family may
 * see: no other picture stands in for it.
 *
 *   <WorkPictures vendor={chosen.vendor} caption={`From the one they chose, ${chosen.vendor.name}`} />
 */
export const WorkPictures = (props: WorkPicturesProps) =>
  props.vendor.coverUrl ? <Pictures {...props} /> : null;
