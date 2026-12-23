import { View } from "react-native";

import { Icon, type IconName } from "@ampm/ui";

/**
 * The square beside a file's name, with a drawing of what it is (Admin-Files, Portal-Files). It says nothing the words
 * beside it don't.
 *
 *   <FileTile icon={fileIcon(file)} />
 */
export function FileTile({ icon }: { readonly icon: IconName }) {
  return (
    <View className="h-11.5 w-11.5 shrink-0 items-center justify-center rounded bg-surface-inset">
      <Icon name={icon} size="md" className="text-primary" />
    </View>
  );
}
