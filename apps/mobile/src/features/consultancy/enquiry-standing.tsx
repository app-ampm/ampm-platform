import type { HotelEnquiryClientView } from "@ampm/core";
import { Card, ProgressBar, Stepper, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { useEnquiryStatus } from "../portal/use-enquiry-status";
import { ENQUIRY_STEPS, enquiryStep } from "./consultancy.format";

export interface EnquiryStandingProps {
  readonly enquiry: HotelEnquiryClientView;
}

/**
 * How far an enquiry has come, on a phone (App-Enquiry): a flower for each step done, and where it stands
 * in a sentence. One closed without a booking has only the sentence.
 */
export function EnquiryStanding({ enquiry }: EnquiryStandingProps) {
  const step = enquiryStep(enquiry);
  const { statusOf } = useEnquiryStatus();
  return (
    <Card className="flex-row items-center gap-3.5 px-4 py-3.5" testID="enquiry-standing">
      {step === null || step < 0 ? null : (
        <ProgressBar
          value={step / ENQUIRY_STEPS.length}
          steps={ENQUIRY_STEPS.length}
          label="Your enquiry"
          valueText={`${step} of ${ENQUIRY_STEPS.length} done`}
          className="w-40 shrink-0"
        />
      )}
      <Text weight="semibold" className="flex-1 text-md">
        {statusOf(enquiry, new Date()).line}
      </Text>
    </Card>
  );
}

/** The same at a desk, where the proposal will be: the steps by name, until AMPM shares one. */
export function EnquiryStandingPaper({ enquiry }: EnquiryStandingProps) {
  const step = enquiryStep(enquiry);
  const { statusOf } = useEnquiryStatus();
  return (
    <Panel title="Where it stands" testID="enquiry-standing">
      <Text weight="bold" className="text-lg">
        {statusOf(enquiry, new Date()).line}
      </Text>
      {step === null || step < 0 ? null : (
        <Stepper orientation="vertical" steps={ENQUIRY_STEPS} current={step} />
      )}
    </Panel>
  );
}
