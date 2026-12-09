/**
 * Las dos listas cerradas de una relación de surtido entre tiendas.
 *
 * Espejan los `CHECK` de `supply_relationships` (migración `0066_2026_12_08` del backend Python).
 * Ver `docs/features/commerce/033-2026-12-02-entregas-en-consignacion.md`.
 */

export const SUPPLY_RELATIONSHIP_STATUSES = [
  /** Una tienda la empezó y la otra todavía no contesta. */
  "pending",
  /** La otra tienda dijo que sí: es el permiso para todo lo demás. */
  "accepted",
  /** La otra tienda dijo que no. Se puede volver a mandar. */
  "rejected",
] as const;

export type SupplyRelationshipStatus =
  (typeof SUPPLY_RELATIONSHIP_STATUSES)[number];

/** Qué lado empezó la relación. Contesta siempre el otro. */
export const SUPPLY_SIDES = [
  /** El punto de venta: pide que la surtan. */
  "retailer",
  /** El proveedor: ofrece surtir. */
  "supplier",
] as const;

export type SupplySide = (typeof SUPPLY_SIDES)[number];
