import { Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

/** An enquiry while it loads: what was said and asked for, beside the proposal. */
export function EnquiryDetailLoading() {
  return (
    <PageColumns
      ratio={1}
      main={
        <>
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </>
      }
      side={<Skeleton className="h-96 w-full" />}
      testID="request-detail-loading"
    />
  );
}
