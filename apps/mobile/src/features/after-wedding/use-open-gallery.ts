import { Linking } from "react-native";

import { useToast } from "@ampm/ui";

/**
 * Opens a wedding's photos on the site that keeps them, outside AMPM.
 *
 *   const open = useOpenGallery();
 *   <Button onPress={() => open(gallery.url)}>Open the gallery</Button>
 */
export function useOpenGallery(): (url: string) => void {
  const toast = useToast();
  return (url) => {
    Linking.openURL(url).catch(() =>
      toast.show({ title: "This device can’t open the gallery", tone: "danger" }),
    );
  };
}
