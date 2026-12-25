import { splitArea } from "./split-area";

const demo = splitArea(() => import("@/features/demo/demo-contact-sheet"));

export const DemoContactSheet = demo.piece("DemoContactSheet");
