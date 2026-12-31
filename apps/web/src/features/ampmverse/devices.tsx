import { cn } from "@ampm/ui/styles";

import { AppPicture } from "./app-picture";
import type { AppPictureName } from "./app-pictures";

export interface PhoneProps {
  readonly name: AppPictureName;
  readonly lazy?: boolean | undefined;
  readonly className?: string | undefined;
}

/** A page of the app inside a phone. */
export function Phone({ name, lazy, className }: PhoneProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-strong bg-surface-inset p-1",
        className,
      )}
    >
      <AppPicture
        name={name}
        shape="phone"
        sizes="(min-width: 1024px) 20rem, 45vw"
        lazy={lazy}
        className="rounded-xl"
      />
    </div>
  );
}

export interface LaptopAndPhoneProps {
  /** False where the page opens on it. */
  readonly lazy?: boolean | undefined;
  readonly className?: string | undefined;
}

/** AMPMverse on a laptop with a phone standing before it: the hotels, and a couple's own wedding. */
export function LaptopAndPhone({ lazy, className }: LaptopAndPhoneProps) {
  return (
    <div className={cn("relative w-full", className)}>
      <div className="mr-12 md:mr-24">
        <div className="mx-3 rounded-t-xl border border-b-0 border-strong bg-surface-inset p-1.5 md:mx-6 md:p-3">
          <AppPicture
            name="hotels"
            shape="desk"
            sizes="(min-width: 1280px) 50rem, 100vw"
            lazy={lazy}
            className="rounded-sm"
          />
        </div>
        <div className="h-2 rounded-b-xl bg-muted md:h-3" />
      </div>
      {/* Absolute: the phone stands before the laptop, on the same table. */}
      <Phone
        name="home"
        lazy={lazy}
        className="absolute bottom-0 right-0 w-1/4 rounded-lg md:w-1/5 md:rounded-2xl"
      />
    </div>
  );
}
