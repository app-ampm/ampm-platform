import type { ReactNode } from "react";

import { Grid } from "@ampm/ui";

/**
 * Two boxes of a form side by side from a tablet up, and one under the other on a phone: what is read as
 * one thing (a city and its state, a distance and its drive).
 *
 *   <FieldPair>
 *     <Input label="City" … />
 *     <Input label="State" … />
 *   </FieldPair>
 */
export function FieldPair({ children }: { readonly children: ReactNode }) {
  return (
    <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={4}>
      {children}
    </Grid>
  );
}
