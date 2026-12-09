import type { SupplyRequestRejection } from "~/domain/supply/supplyRequest";
import type { SupplyRelationshipStatus } from "~/domain/supply/vocabulary";

/**
 * La clave del catálogo `supply` de cada valor de las listas cerradas del surtido.
 *
 * Un mapa y no una clave compuesta en tiempo de ejecución: así cada clave se encuentra con grep, y
 * añadir un motivo o un estado sin su frase es un error de `pnpm typecheck`.
 */
export const REJECTION_MESSAGE_KEY = {
  "no-store": "rejectionNoStore",
  "store-not-found": "rejectionStoreNotFound",
  "own-store": "rejectionOwnStore",
  "no-owner": "rejectionNoOwner",
  "already-pending": "rejectionAlreadyPending",
  "already-supplying": "rejectionAlreadySupplying",
} as const satisfies Record<SupplyRequestRejection, string>;

export const STATUS_MESSAGE_KEY = {
  pending: "statusPending",
  accepted: "statusAccepted",
  rejected: "statusRejected",
} as const satisfies Record<SupplyRelationshipStatus, string>;
