import { View } from "react-native";

import { cn } from "../../lib/cn";
import { glassStyles } from "./glass-panel.styles";
import type { GlassPanelProps } from "./glass-panel.types";

/**
 * A solid panel under Peacock Night's name, kept until every screen uses `Card` (step 12 of the build
 * plan). New code takes `Card`.
 *
 *   <GlassPanel className="gap-3 p-5">…</GlassPanel>
 *   <GlassPanel recipe="gold" className="rounded-full px-4 py-3">…</GlassPanel>
 */
export function GlassPanel({ recipe = "base", className, ...rest }: GlassPanelProps) {
  return (
    <View
      className={cn("rounded-xl md:rounded-2xl", glassStyles({ recipe }), className)}
      {...rest}
    />
  );
}
