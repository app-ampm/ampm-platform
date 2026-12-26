import type { Car } from "@ampm/core";
import { Button, Grid, Input, Sheet, Stack } from "@ampm/ui";

import { CAR_LABELS } from "./car-form";
import { useCarForm, type CarForm, type CarFormTarget } from "./use-car-form";

const NAME_MAX = 40;
const PLATE_MAX = 20;
const DRIVER_MAX = 80;
const TWO = { base: 1, md: 2, lg: 2, xl: 2 } as const;

function TheCar({ form: { draft, patch, errors, fieldRef } }: { readonly form: CarForm }) {
  return (
    <>
      <Grid columns={TWO} gap={4}>
        <Input
          label={CAR_LABELS.name}
          required
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          placeholder="e.g. Van 3"
          maxLength={NAME_MAX}
          errorText={errors.name}
          ref={fieldRef("name")}
          testID="car-name"
        />
        <Input
          label={CAR_LABELS.seats}
          required
          value={draft.seats}
          onChangeText={(seats) => patch({ seats })}
          keyboardType="number-pad"
          maxLength={2}
          helpText="Leave out the driver’s"
          errorText={errors.seats}
          ref={fieldRef("seats")}
          testID="car-seats"
        />
      </Grid>
      <Input
        label="Number plate"
        value={draft.registration}
        onChangeText={(registration) => patch({ registration })}
        placeholder="e.g. RJ 27 AB 1234"
        autoCapitalize="characters"
        maxLength={PLATE_MAX}
        testID="car-plate"
      />
    </>
  );
}

function TheDriver({ form: { draft, patch, errors, fieldRef } }: { readonly form: CarForm }) {
  return (
    <Grid columns={TWO} gap={4}>
      <Input
        label="Driver"
        value={draft.driverName}
        onChangeText={(driverName) => patch({ driverName })}
        placeholder="e.g. Suresh"
        maxLength={DRIVER_MAX}
        testID="car-driver"
      />
      <Input
        label={CAR_LABELS.driverPhone}
        value={draft.driverPhone}
        onChangeText={(driverPhone) => patch({ driverPhone })}
        keyboardType="phone-pad"
        errorText={errors.driverPhone}
        ref={fieldRef("driverPhone")}
        testID="car-phone"
      />
    </Grid>
  );
}

export interface CarFormSheetProps extends CarFormTarget {
  /** Asks before one is taken off the wedding; left out for whoever may not. */
  readonly onRemove: ((car: Car) => void) | undefined;
}

/**
 * One of the wedding's cars: what it is called, how many it takes and who drives it (TW-56, D-389).
 *
 *   <CarFormSheet {...{ projectId, cars }} target="new" onClose={close} onRemove={ask} />
 */
export function CarFormSheet({ onRemove, ...props }: CarFormSheetProps) {
  const form = useCarForm(props);
  const { car } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={car ? car.name : "Add a car"}
      footer={
        <Stack gap={2}>
          <Button fullWidth loading={form.isPending} onPress={form.submit} testID="car-save">
            Save
          </Button>
          {car && onRemove ? (
            <Button
              variant="link"
              size="sm"
              className="self-center"
              onPress={() => onRemove(car)}
              testID="car-remove"
            >
              Take it off the wedding
            </Button>
          ) : null}
        </Stack>
      }
      testID="car-sheet"
    >
      <Stack gap={4}>
        <TheCar form={form} />
        <TheDriver form={form} />
      </Stack>
    </Sheet>
  );
}
