import { Skeleton, Stack } from "@ampm/ui";

/** An enquiry while it loads: its picture or its standing, then the proposal and what was asked for. */
export function EnquiryDetailLoading() {
  return (
    <Stack gap={4} testID="request-detail-loading">
      <Skeleton className="h-20 w-full rounded-xl md:h-80 md:rounded-3xl" />
      <Skeleton className="h-64 w-full rounded-xl md:rounded-3xl" />
      <Skeleton className="h-32 w-full rounded-xl md:rounded-3xl" />
    </Stack>
  );
}
