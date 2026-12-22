import { Pressable } from "react-native";

import { Avatar, cn, focusRingStyles, pagePress } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

/** The person's initials at the top of a phone's home, opening their account; nothing without a name. */
export function AccountAvatar({ name }: { readonly name: string }) {
  const link = usePageLink();
  if (name.trim() === "") return null;
  return (
    <Pressable
      accessibilityLabel="Your account"
      {...pagePress(link("/account"))}
      className={cn("rounded-full active:opacity-80", focusRingStyles)}
    >
      <Avatar name={name} />
    </Pressable>
  );
}
