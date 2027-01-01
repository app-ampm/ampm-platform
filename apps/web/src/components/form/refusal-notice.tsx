import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

/**
 * Why a form did not go through, over its button: inside a line with the problem icon, for on an ivory card a fill alone
 * looks like any other line of the form. Announced as it appears.
 *
 *   {notice ? <RefusalNotice message={notice} /> : null}
 */
export function RefusalNotice({ message }: { readonly message: string }) {
  return (
    <p
      role="alert"
      className={cn(
        calloutStyles({ look: "waiting" }),
        textStyles({ variant: "bodySmall", tone: "primary" }),
      )}
    >
      <SiteIcon name="alert-circle" className="mt-0.5 shrink-0 text-alert" />
      <span className="min-w-0 flex-1">{message}</span>
    </p>
  );
}
