import { Skeleton, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PageColumns } from "@/components/page-columns";

import type { WayBack } from "./enquiry-heading";

/** The shapes of the loaded request while it arrives, so nothing jumps; the way back works already. */
export function EnquiryPaneLoading({ back }: { readonly back: WayBack }) {
  return (
    <Stack gap={8} testID="staff-enquiry-loading">
      <Stack gap={5}>
        <Stack gap={2.5}>
          <BackLink label={back.label} onPress={back.onPress} />
          <Skeleton className="h-12 w-64" />
          <Skeleton shape="text" className="w-52" />
        </Stack>
        <Skeleton className="h-10 w-full rounded" />
      </Stack>
      <PageColumns
        look="close"
        main={
          <Stack gap={4}>
            <Skeleton className="h-9 w-52" />
            <Skeleton className="h-28 w-full rounded-md" />
            <Skeleton className="h-28 w-full rounded-md" />
          </Stack>
        }
        side={<Skeleton className="h-80 w-full rounded-md" />}
      />
    </Stack>
  );
}
