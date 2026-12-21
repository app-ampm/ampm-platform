import type { StaticImageData } from "next/image";

import aravalli from "@ampm/ui/art/aravalli.svg";
import backwater from "@ampm/ui/art/backwater.svg";
import beach from "@ampm/ui/art/beach.svg";
import coffee from "@ampm/ui/art/coffee.svg";
import dunes from "@ampm/ui/art/dunes.svg";
import feather from "@ampm/ui/art/feather.svg";
import fort from "@ampm/ui/art/fort.svg";
import ganga from "@ampm/ui/art/ganga.svg";
import garden from "@ampm/ui/art/garden.svg";
import haldi from "@ampm/ui/art/haldi.svg";
import haveli from "@ampm/ui/art/haveli.svg";
import hills from "@ampm/ui/art/hills.svg";
import homeFront from "@ampm/ui/art/home-front.svg";
import invite from "@ampm/ui/art/invite.svg";
import lake from "@ampm/ui/art/lake.svg";
import lakeNomoon from "@ampm/ui/art/lake-nomoon.svg";
import marigold from "@ampm/ui/art/marigold.svg";
import marigoldDim from "@ampm/ui/art/marigold-dim.svg";
import marigoldDimLight from "@ampm/ui/art/marigold-dim-light.svg";
import mehendi from "@ampm/ui/art/mehendi.svg";
import peacock from "@ampm/ui/art/peacock.svg";
import photo from "@ampm/ui/art/photo.svg";
import sangeet from "@ampm/ui/art/sangeet.svg";
import skyWide from "@ampm/ui/art/sky-wide.svg";
import thali from "@ampm/ui/art/thali.svg";
import toran from "@ampm/ui/art/toran.svg";
import toranWide from "@ampm/ui/art/toran-wide.svg";
import wedding from "@ampm/ui/art/wedding.svg";
import wideFront from "@ampm/ui/art/wide-front.svg";
import type { ArtName } from "@ampm/ui/styles";

/**
 * Festival Night's drawings for the website: the same files the apps bundle, served from `/_next/static`
 * under a name that changes with the picture.
 */
export const art: Readonly<Record<ArtName, StaticImageData>> = {
  aravalli,
  backwater,
  beach,
  coffee,
  dunes,
  feather,
  fort,
  ganga,
  garden,
  haldi,
  haveli,
  hills,
  "home-front": homeFront,
  invite,
  lake,
  "lake-nomoon": lakeNomoon,
  marigold,
  "marigold-dim": marigoldDim,
  "marigold-dim-light": marigoldDimLight,
  mehendi,
  peacock,
  photo,
  sangeet,
  "sky-wide": skyWide,
  thali,
  toran,
  "toran-wide": toranWide,
  wedding,
  "wide-front": wideFront,
};
