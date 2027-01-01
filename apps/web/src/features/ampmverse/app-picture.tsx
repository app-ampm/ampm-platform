import Image from "next/image";

import { cn } from "@ampm/ui/styles";

import { APP_PICTURES, type AppPictureName } from "./app-pictures";

/** The shape of each window a picture was taken in, so that a page keeps its room before the picture arrives. */
const SHAPES = {
  desk: { width: 1440, height: 900 },
  tall: { width: 1440, height: 1000 },
  wide: { width: 1360, height: 640 },
  phone: { width: 390, height: 844 },
} as const;

export interface AppPictureProps {
  readonly name: AppPictureName;
  readonly shape: keyof typeof SHAPES;
  /** How wide it is shown, so that a phone loads a small copy. */
  readonly sizes: string;
  readonly lazy?: boolean | undefined;
  readonly className?: string | undefined;
}

/** One of AMPM's own pages, as a picture that takes the width it is given. */
export function AppPicture({ name, shape, sizes, lazy = true, className }: AppPictureProps) {
  const { file, label } = APP_PICTURES[name];
  return (
    <Image
      src={file}
      alt={label}
      {...SHAPES[shape]}
      sizes={sizes}
      loading={lazy ? "lazy" : "eager"}
      className={cn("block h-auto w-full", className)}
    />
  );
}
