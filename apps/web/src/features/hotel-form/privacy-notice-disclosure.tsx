import { NoticeDisclosure } from "@/components/form/notice-disclosure";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";
import { PRIVACY_NOTICE } from "./privacy-notice";

export interface PrivacyNoticeDisclosureProps {
  /** AMPM's help contact, the address for questions and complaints; whom to ask while it is unset. */
  readonly helpContact: string | null;
}

/**
 * The privacy notice (plan §9.3) behind the site's disclosure, on the welcome page and again beside the
 * details page's tick, so it can be read before it is accepted.
 *
 *   <PrivacyNoticeDisclosure helpContact={state.helpContact} />
 */
export function PrivacyNoticeDisclosure({ helpContact }: PrivacyNoticeDisclosureProps) {
  return (
    <NoticeDisclosure
      summary={COPY.details.readNotice}
      dated={PRIVACY_NOTICE.dated}
      parts={PRIVACY_NOTICE.parts}
      closing={`${PRIVACY_NOTICE.contactLead} ${helpContact ?? COPY.helpFallback}`}
    />
  );
}
