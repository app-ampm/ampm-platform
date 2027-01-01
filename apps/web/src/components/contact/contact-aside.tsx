import { cn, textStyles } from "@ampm/ui/styles";

import { ContactChannelList } from "./contact-channel-list";
import type { ReachableChannel } from "./contact-channels";
import { ENQUIRY_COPY as COPY } from "./enquiry-copy";

const HEADING = cn(textStyles({ variant: "heading" }), "text-3xl xl:text-4xl");

/** AMPM's own channels, once it has given them, for whoever would rather not write. */
function TalkFirst({ channels }: { readonly channels: readonly ReachableChannel[] }) {
  if (channels.length === 0) return null;
  return (
    <section className="flex flex-col gap-3.5">
      <h2 className={HEADING}>{COPY.talkFirst}</h2>
      <ContactChannelList channels={channels} />
    </section>
  );
}

/** Beside the enquiry's form: how to reach AMPM another way, and what happens after Send. */
export function ContactAside({ channels }: { readonly channels: readonly ReachableChannel[] }) {
  return (
    <>
      <TalkFirst channels={channels} />
      <section className="flex flex-col gap-3.5">
        <h2 className={HEADING}>{COPY.next}</h2>
        <ol>
          {COPY.nextSteps.map(({ title, detail }) => (
            <li key={title} className="flex flex-col gap-0.5 border-t border-subtle py-4">
              <span className={cn(textStyles({ weight: "bold" }), "text-md lg:text-md")}>
                {title}
              </span>
              <span className={cn(textStyles({ tone: "body" }), "text-md lg:text-md")}>
                {detail}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
