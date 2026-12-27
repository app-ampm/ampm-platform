import type { ReactNode } from "react";
import { View } from "react-native";

export interface ApartFrameProps {
  readonly isApart: boolean | undefined;
  readonly children: ReactNode;
}

/** A group of the settings list. One that stands apart has a line over it and room to the groups before. */
export function ApartFrame({ isApart, children }: ApartFrameProps) {
  if (!isApart) return children;
  return (
    <View className="mt-10 border-t border-subtle pt-6" testID="admin-apart">
      {children}
    </View>
  );
}
