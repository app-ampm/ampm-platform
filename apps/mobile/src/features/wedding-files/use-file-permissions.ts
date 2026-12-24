import {
  weddingFileType,
  type WeddingFile,
  type WeddingFileType,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { can, canWeddingFile, weddingFileTypesFor, type WeddingFileAction } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const FILES = "documents.documents_on_records_role";

/** What the person may do with one file as it stands. */
export interface FileRights {
  /** Let the family open the newest version of it. */
  readonly canShare: boolean;
  readonly canTakeBack: boolean;
  readonly canReplace: boolean;
  readonly canRemove: boolean;
}

export interface FilePermissions {
  /** Whether the wedding has a Files tab for them. */
  readonly canOpen: boolean;
  /** What they may add; nothing for someone who only reads. */
  readonly addable: readonly WeddingFileType[];
  readonly rightsOn: (file: WeddingFile) => FileRights;
}

const NOTHING: FileRights = {
  canShare: false,
  canTakeBack: false,
  canReplace: false,
  canRemove: false,
};

/**
 * What the person may do with the files of a wedding (permission-matrix §5.14, D-339). A file on a record is changed
 * where that record is, so nothing can be done with it here but opening it; what the family sent stays as they sent it.
 * Nothing changes on a finished wedding. The server decides.
 *
 *   const { addable, rightsOn } = useFilePermissions(wedding);
 *   const { canShare } = rightsOn(file);
 */
export function useFilePermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): FilePermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const isOpen = wedding.status !== "closed";
  const rightsOn = (file: WeddingFile): FileRights => {
    const kept = weddingFileType.safeParse(file.type);
    if (!principal || !isOpen || file.source !== "wedding" || !kept.success) return NOTHING;
    const may = (action: WeddingFileAction): boolean =>
      canWeddingFile(principal, action, { projectId, type: kept.data });
    const { byFamily, familyVersion, versionNumber } = file;
    return {
      canShare: familyVersion !== versionNumber && may("share"),
      canTakeBack: !byFamily && familyVersion !== null && may("share"),
      canReplace: !byFamily && may("update"),
      canRemove: may("delete"),
    };
  };
  return {
    canOpen: principal !== null && can(principal, `${FILES}.read`, { projectId }),
    addable: principal && isOpen ? weddingFileTypesFor(principal, "create", projectId) : [],
    rightsOn,
  };
}

/** Whether there is anything to do with a file but open it. */
export const hasRights = (rights: FileRights): boolean => Object.values(rights).some(Boolean);
