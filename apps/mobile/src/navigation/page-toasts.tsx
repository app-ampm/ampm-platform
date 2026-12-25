import { usePathname } from "expo-router";
import type { ReactNode } from "react";

import { ToastProvider } from "@ampm/ui";

import { useGroundAt, useKeepGround } from "./page-ground";

/**
 * The toasts over the pages: paper over night, midnight over the team's light pages. It is round every page, so the
 * device's note of the ground is kept from here too.
 *
 *   <PageToasts><AppStack /></PageToasts>
 */
export function PageToasts({ children }: { readonly children: ReactNode }) {
  useKeepGround();
  return <ToastProvider ground={useGroundAt()(usePathname())}>{children}</ToastProvider>;
}
