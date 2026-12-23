import { useLocalSearchParams } from "expo-router";

import { VendorFormScreen } from "@/features/vendors/vendor-form-screen";

export default function EditVendorRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  // Another vendor is another form: what was typed for one never shows on the next.
  return <VendorFormScreen key={vendorId} vendorId={vendorId} />;
}
