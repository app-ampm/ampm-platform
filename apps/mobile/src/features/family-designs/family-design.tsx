import { useState, type ReactNode } from "react";

import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";
import { useLayoutAt } from "@ampm/ui";

import { DesignStage } from "@/features/designs/design-stage";
import { useDesignTalk } from "@/features/designs/use-design-talk";

import { DeskDesign } from "./desk-design";
import { PhoneDesign } from "./phone-design";

export interface FamilyDesignProps {
  readonly projectId: string;
  readonly design: ClientDesignDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

interface VersionProps extends FamilyDesignProps {
  readonly version: ClientDesignVersion;
  readonly onChoose: (versionId: string) => void;
}

/** One version on the page: made afresh for another, whose pictures and comments are its own. */
function VersionPage({ projectId, design, version, onChoose, onBack, tabBar }: VersionProps) {
  const isPhone = !useLayoutAt("md");
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const at = { projectId, designId: design.id, versionId: version.id, side: "client" } as const;
  const talk = useDesignTalk(at);
  // Without a picture there is nothing to open on: its name heads the page as it does at a desk.
  const Layout = isPhone && picture ? PhoneDesign : DeskDesign;
  return (
    <Layout
      {...{ projectId, design, version, talk, onChoose, onBack, tabBar }}
      pictureId={picture?.id}
      onShow={show}
      stage={(className) => (
        <DesignStage
          {...{ design, picture, talk, className }}
          reader="client"
          canPin={version.canComment}
        />
      )}
    />
  );
}

/**
 * One design of the family's (CP-29, AApprovals and AmApprovals, D-337): the newest version they were shown until another
 * is chosen, with its pictures, the comments pinned on them, and the family's answer.
 *
 *   <FamilyDesign projectId={wedding.id} design={design} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyDesign(props: FamilyDesignProps) {
  const { versions } = props.design;
  const [chosenId, setChosenId] = useState<string | null>(null);
  const version = versions.find(({ id }) => id === chosenId) ?? versions[0];
  if (!version) return null;
  return <VersionPage key={version.id} {...props} version={version} onChoose={setChosenId} />;
}
