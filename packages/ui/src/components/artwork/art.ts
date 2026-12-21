// The apps type-check this source with their own settings, which do not list the declaration file.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../../assets.d.ts" />
import aravalli from "../../../assets/art/aravalli.svg";
import backwater from "../../../assets/art/backwater.svg";
import beach from "../../../assets/art/beach.svg";
import coffee from "../../../assets/art/coffee.svg";
import dunes from "../../../assets/art/dunes.svg";
import feather from "../../../assets/art/feather.svg";
import fort from "../../../assets/art/fort.svg";
import ganga from "../../../assets/art/ganga.svg";
import garden from "../../../assets/art/garden.svg";
import haldi from "../../../assets/art/haldi.svg";
import haveli from "../../../assets/art/haveli.svg";
import hills from "../../../assets/art/hills.svg";
import homeFront from "../../../assets/art/home-front.svg";
import invite from "../../../assets/art/invite.svg";
import lake from "../../../assets/art/lake.svg";
import lakeNomoon from "../../../assets/art/lake-nomoon.svg";
import marigold from "../../../assets/art/marigold.svg";
import marigoldDim from "../../../assets/art/marigold-dim.svg";
import marigoldDimLight from "../../../assets/art/marigold-dim-light.svg";
import mehendi from "../../../assets/art/mehendi.svg";
import peacock from "../../../assets/art/peacock.svg";
import photo from "../../../assets/art/photo.svg";
import sangeet from "../../../assets/art/sangeet.svg";
import skyWide from "../../../assets/art/sky-wide.svg";
import thali from "../../../assets/art/thali.svg";
import toran from "../../../assets/art/toran.svg";
import toranWide from "../../../assets/art/toran-wide.svg";
import wedding from "../../../assets/art/wedding.svg";
import wideFront from "../../../assets/art/wide-front.svg";

import type { ArtName } from "../../lib/scenes";

/** Every drawing of Festival Night, bundled with the app (docs/design/festival-night.md §4). */
export const art: Readonly<Record<ArtName, number>> = {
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
