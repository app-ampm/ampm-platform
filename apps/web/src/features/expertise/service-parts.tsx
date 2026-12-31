import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import { ENQUIRY_HREF, capsLinkStyles } from "@/components/site";

import { EXPERTISE_COPY } from "./expertise-content";

/** What a service covers, a line each. */
export function CoversList({ covers }: { readonly covers: readonly string[] }) {
  return (
    <ul>
      {covers.map((line) => (
        <li
          key={line}
          className={cn(textStyles(), "border-t border-subtle py-3.5 text-md lg:text-md")}
        >
          {line}
        </li>
      ))}
    </ul>
  );
}

/** "Discuss this service": the enquiry. Read out with the service's name, since four stand on the page. */
export function DiscussLink({ service }: { readonly service: string }) {
  return (
    <Link href={ENQUIRY_HREF} className={capsLinkStyles}>
      {EXPERTISE_COPY.discuss}
      <span className="sr-only">{`: ${service}`}</span>
    </Link>
  );
}
