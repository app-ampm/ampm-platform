import { cn, skeletonStyles, textStyles } from "@ampm/ui/styles";

/**
 * The page while the link opens or a signed-in page loads: a heading's line, then a page's, in the page's
 * own quiet shade, and the words in a status region.
 *
 *   <LoadingStep label="Opening your link…" />
 */
export function LoadingStep({ label }: { readonly label: string }) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-7 md:gap-9">
      <div aria-hidden className={cn(skeletonStyles({ shape: "text" }), "h-14 w-2/3 lg:h-18")} />
      <div className="flex flex-col gap-5">
        <p role="status" className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {label}
        </p>
        {["w-1/3", "w-4/5", "w-full", "w-2/3"].map((width) => (
          <div key={width} aria-hidden className={cn(skeletonStyles({ shape: "text" }), width)} />
        ))}
      </div>
    </div>
  );
}
