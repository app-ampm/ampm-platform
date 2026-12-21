import type { ReactNode } from "react";

import { cn } from "@ampm/ui/styles";

import { formCardStyles } from "../form-card.styles";

/**
 * Questions that need no heading of their own, on one cream card of the section's page.
 *
 *   <FieldCard><TextField … /></FieldCard>
 */
export function FieldCard({ children }: { readonly children: ReactNode }) {
  return <div className={cn(formCardStyles, "gap-4.5")}>{children}</div>;
}
