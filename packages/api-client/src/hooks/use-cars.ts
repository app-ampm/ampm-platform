import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  driversSheetFile,
  weddingCars,
  type CarInput,
  type DriversSheetFile,
  type RideInput,
  type WeddingCars,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { LiveReadOptions } from "./use-travel";
import { travelKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * The cars of a wedding and their rides (TW-56, D-388, D-389). They hang under its travel, so a flight that moves has who
 * is in which car read again. Every write answers with all of them, which is then what is on show.
 */

const carsKey = (projectId: string) => [...travelKey(projectId), "cars"] as const;
const carsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/cars`;

/** Every car by name and every ride, the soonest first. Asked only for whoever may read them. */
export function useWeddingCars(
  projectId: string,
  { enabled = true, refetchInterval }: LiveReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<WeddingCars>({
    queryKey: carsKey(projectId),
    queryFn: ({ signal }) => api.get(carsPath(projectId), weddingCars, signal),
    enabled,
    refetchInterval: refetchInterval ?? false,
  });
}

interface CarsWrite {
  readonly method: "POST" | "PUT" | "DELETE";
  /** After the cars' own address: nothing, a car, or a ride. */
  readonly path: string;
  readonly body?: object;
}

function useCarsWrite<Given>(projectId: string, write: (given: Given) => CarsWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = carsKey(projectId);
  return useMutation<WeddingCars, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${carsPath(projectId)}${path}`, { ...sent, schema: weddingCars });
    },
    onSuccess: async (cars) => {
      // One asked for before the change would put the old ones back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, cars);
    },
    // Somebody else was first, or it is gone: what is on show is not how it stands.
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

export const useAddCar = (projectId: string) =>
  useCarsWrite<CarInput>(projectId, (body) => ({ method: "POST", path: "", body }));

export interface CarChange {
  readonly carId: string;
  /** The car, whole. */
  readonly car: CarInput;
}

export const useChangeCar = (projectId: string) =>
  useCarsWrite<CarChange>(projectId, ({ carId, car }) => ({
    method: "PUT",
    path: `/${carId}`,
    body: car,
  }));

/** Take a car off the wedding, by its id; refused while it still has rides. */
export const useRemoveCar = (projectId: string) =>
  useCarsWrite<string>(projectId, (carId) => ({ method: "DELETE", path: `/${carId}` }));

/** Send a car for some guests; they leave the one they were in that way. */
export const useAddRide = (projectId: string) =>
  useCarsWrite<RideInput>(projectId, (body) => ({ method: "POST", path: "/rides", body }));

export interface RideChange {
  readonly rideId: string;
  /** The ride, whole: saving it says that its people were looked at again. */
  readonly ride: RideInput;
}

export const useChangeRide = (projectId: string) =>
  useCarsWrite<RideChange>(projectId, ({ rideId, ride }) => ({
    method: "PUT",
    path: `/rides/${rideId}`,
    body: ride,
  }));

/** Call one off, by its id: its people then have no car that way. */
export const useRemoveRide = (projectId: string) =>
  useCarsWrite<string>(projectId, (rideId) => ({ method: "DELETE", path: `/rides/${rideId}` }));

/** Take the drivers' sheet for one day, a PDF in base64; the server keeps that it was taken. */
export function useTakeDriversSheet(projectId: string) {
  const api = useApiClient();
  return useMutation<DriversSheetFile, Error, string>({
    mutationFn: (date) =>
      api.request(`${carsPath(projectId)}/drivers-sheet`, {
        method: "POST",
        body: { date },
        schema: driversSheetFile,
      }),
  });
}
