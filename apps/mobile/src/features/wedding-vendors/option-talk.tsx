import { useVendorConversation, useWriteAboutVendor } from "@ampm/api-client";
import type { VendorOptionItem } from "@ampm/core";

import { Conversation } from "@/components/conversation";
import { Panel } from "@/components/panel";

import { isGone } from "./vendor-options.format";

export interface OptionTalkProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  /** Whether this person may write back to the family. */
  readonly canWrite: boolean;
}

/**
 * What the family and AMPM say to each other about a vendor (D-333), the one part of its page both sides read; so
 * nothing of a quote or a phone number is written here.
 *
 *   <OptionTalk projectId={wedding.id} option={option} canWrite={rights.canWriteToFamily} />
 */
export function OptionTalk({ projectId, option, canWrite }: OptionTalkProps) {
  const at = { projectId, optionId: option.id, side: "staff" } as const;
  const said = useVendorConversation(at);
  const send = useWriteAboutVendor(at);
  const over = isGone(option)
    ? "This vendor is off the wedding, so nothing more is said here."
    : "You can read this, and those who run the wedding’s vendors write in it.";
  return (
    <Panel title="With the family" testID="option-talk">
      <Conversation
        said={said}
        send={send}
        reader="ampm"
        empty="Nothing said yet. The family can ask about them here, and reads what you write."
        closed={canWrite ? undefined : over}
        placeholder="Write to the family"
        name={`option-talk-${option.id}`}
      />
    </Panel>
  );
}
