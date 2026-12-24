import { useWeddingFunctions } from "@ampm/api-client";
import type { StaffClientRequest } from "@ampm/core";

import { aboutChoices, type AboutChoice } from "@/features/requests/ask.format";
import { functionLook } from "@/features/wedding-functions/function-look";

/**
 * What a request of this wedding can be about: its functions, then what every wedding has. The one it is about
 * already stays offered, though it was called off or its reader can't open the functions.
 *
 *   const choices = useAboutChoices(request.wedding.id, request.function);
 */
export function useAboutChoices(
  projectId: string | null,
  current: StaffClientRequest["function"] = null,
): readonly AboutChoice[] {
  const functions = useWeddingFunctions(projectId ?? "", { enabled: projectId !== null });
  const choices = aboutChoices(functions.data?.items ?? []);
  if (!current || choices.some(({ key }) => key === current.id)) return choices;
  const { id, name, typeKey } = current;
  return [{ key: id, label: name, of: functionLook({ key: typeKey }).colour }, ...choices];
}
