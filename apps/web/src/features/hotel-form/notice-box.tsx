import type { ReactNode, Ref } from "react";

import { calloutStyles, cn } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

export interface NoticeBoxProps {
  /** needs: inside a gold line, for what waits for the person. done: a quiet panel, for what is settled. */
  readonly look: "needs" | "done";
  readonly children: ReactNode;
  /** For a box that takes focus as it appears. */
  readonly id?: string | undefined;
  readonly boxRef?: Ref<HTMLDivElement> | undefined;
  readonly className?: string | undefined;
}

/**
 * A notice on a page of the hotel form: its gold icon, and its words beside it. The caller says how it is
 * announced, inside.
 *
 *   <NoticeBox look="needs"><p role="alert">…</p></NoticeBox>
 */
export function NoticeBox({ look, children, id, boxRef, className }: NoticeBoxProps) {
  const isDone = look === "done";
  return (
    <div
      id={id}
      ref={boxRef}
      tabIndex={boxRef === undefined ? undefined : -1}
      className={cn(
        calloutStyles({ look: isDone ? "note" : "waiting" }),
        "min-w-0 px-4.5 py-4 outline-none",
        isDone && "bg-surface-elevated",
        className,
      )}
    >
      <SiteIcon name={isDone ? "check" : "alert-circle"} className="mt-0.5 text-accent" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">{children}</div>
    </div>
  );
}
