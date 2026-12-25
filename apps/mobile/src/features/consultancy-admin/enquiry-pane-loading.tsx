import { Skeleton, Stack } from "@ampm/ui";

import { EnquiryFrame, type WayBack } from "./enquiry-frame";

/** The shapes of the loaded enquiry while it arrives, so nothing jumps; the way back works already. */
export function EnquiryPaneLoading({ back }: { readonly back?: WayBack | undefined }) {
  return (
    <EnquiryFrame
      picture={<Skeleton className="absolute inset-0 h-full w-full rounded-none" />}
      back={back}
      testID="staff-enquiry-loading"
    >
      <Stack gap={2}>
        <Skeleton className="h-9 w-64" />
        <Skeleton shape="text" className="w-52" />
      </Stack>
      <Skeleton className="h-11 w-72 rounded-full" />
      <Skeleton className="h-24 w-full rounded-lg" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </EnquiryFrame>
  );
}
