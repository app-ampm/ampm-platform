import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const VendorFormScreen = teamScreen("VendorFormScreen");

export default function EditVendorRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  // Another vendor is another form: what was typed for one never shows on the next.
  return <VendorFormScreen key={vendorId} vendorId={vendorId} />;
}
