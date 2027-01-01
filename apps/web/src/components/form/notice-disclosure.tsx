import { cn, flatTintStyles, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";

export interface NoticeDisclosureProps {
  /** The words that open it ("Privacy notice"). */
  readonly summary: string;
  readonly parts: readonly { readonly heading: string; readonly paragraphs: readonly string[] }[];
  /** A quiet line over the parts: the notice's day. */
  readonly dated?: string | undefined;
  /** The last line: whom to ask. */
  readonly closing?: string | undefined;
  /** card: in a box of its own. quiet: underlined words, with the box only round the open notice (ARsvp1). */
  readonly look?: "card" | "quiet" | undefined;
}

/**
 * A privacy notice behind a native disclosure, so it can be read before anything is given. The summary is a
 * 44px target with the focus ring; the notice opens in a flat tint with a heading for each part.
 *
 *   <NoticeDisclosure summary="Privacy notice" parts={RSVP_NOTICE} />
 */
export function NoticeDisclosure({
  summary,
  parts,
  dated,
  closing,
  look = "card",
}: NoticeDisclosureProps) {
  const isCard = look === "card";
  return (
    <details
      className={cn("text-left", isCard ? [flatTintStyles, "rounded-lg px-4"] : "open:w-full")}
    >
      <summary
        className={cn(
          linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
          focusRingStyles,
          "flex min-h-touch cursor-pointer items-center rounded-sm",
          !isCard && "w-fit",
        )}
      >
        {summary}
      </summary>
      <div
        className={cn(
          "flex flex-col gap-4 pb-4",
          !isCard && [flatTintStyles, "rounded-lg p-4 md:p-5"],
        )}
      >
        {dated ? (
          <p className={textStyles({ variant: "caption", tone: "muted" })}>{dated}</p>
        ) : null}
        {parts.map((part) => (
          <section key={part.heading} className="flex flex-col gap-1.5">
            <h2 className={textStyles({ variant: "label", tone: "primary" })}>{part.heading}</h2>
            {part.paragraphs.map((paragraph) => (
              <p key={paragraph} className={textStyles({ variant: "bodySmall", tone: "body" })}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        {closing ? (
          <p className={textStyles({ variant: "bodySmall", tone: "body" })}>{closing}</p>
        ) : null}
      </div>
    </details>
  );
}
