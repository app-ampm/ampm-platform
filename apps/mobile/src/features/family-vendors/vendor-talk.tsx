import {
  hasSampleWedding,
  useMe,
  useVendorConversation,
  useWriteAboutVendor,
} from "@ampm/api-client";

import { Conversation } from "@/components/conversation";
import { Panel } from "@/components/panel";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import type { Offer } from "./family-works";

export interface VendorTalkProps {
  readonly projectId: string;
  readonly offer: Offer;
}

/** Why nothing more is written, once it isn't. */
function closedBy({ option }: Offer, isStopped: boolean): string | undefined {
  if (isStopped) return "You can write here again once your wedding is under way.";
  if (option.standing === "declined") return "You said no to them, so this is only here to read.";
  if (option.standing === "withdrawn")
    return "We don’t offer them any more, so this is only here to read.";
  return undefined;
}

/**
 * What the family and AMPM say to each other about a vendor (CP-27, D-333). AMPM asks the vendor; the family never
 * does. A demo's sample wedding has nobody to answer, so it has none.
 *
 *   <VendorTalk projectId={wedding.id} offer={offer} />
 */
export function VendorTalk({ projectId, offer }: VendorTalkProps) {
  const isSample = hasSampleWedding(useMe().data);
  if (isSample) return null;
  return <Talk projectId={projectId} offer={offer} />;
}

function Talk({ projectId, offer }: VendorTalkProps) {
  const at = { projectId, optionId: offer.option.id, side: "client" } as const;
  const said = useVendorConversation(at);
  const send = useWriteAboutVendor(at);
  const isStopped = useWeddingStops()(projectId) !== null;
  return (
    <Panel title="Ask us about them" tone="night" testID="vendor-talk">
      <Conversation
        said={said}
        send={send}
        reader="client"
        empty={`We ask ${offer.option.vendor.name} for you, and answer here.`}
        closed={closedBy(offer, isStopped)}
        placeholder="Write to AMPM"
        name={`vendor-talk-${offer.option.id}`}
      />
    </Panel>
  );
}
