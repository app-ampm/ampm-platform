import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { parseCompareIds } from "@/features/hotels/compare-address";

const CompareScreen = clientScreen("CompareScreen");

export default function CompareRoute() {
  const { ids } = useLocalSearchParams<{ ids?: string | string[] }>();
  return <CompareScreen ids={parseCompareIds(ids)} />;
}
