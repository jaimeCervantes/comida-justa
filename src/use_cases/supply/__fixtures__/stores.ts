import type { NamedSupplyStore } from "~/domain/supply/ports";
import type { StoredSupplyRelationship } from "./inMemorySupplyRelationships";

/** Las tiendas de los escenarios de `src/e2e/consignacion/consignacion.feature`. */
export const DUENA_HAZLO_SANO = "duena-hazlo-sano";
export const DUENO_KAFIM = "dueno-kafim";
export const CUENTA_SIN_TIENDA = "cuenta-sin-tienda";

export const HAZLO_SANO: NamedSupplyStore = {
  id: "hazlo-sano",
  name: "Hazlo Sano",
  ownerId: DUENA_HAZLO_SANO,
};

export const KAFIM: NamedSupplyStore = {
  id: "kafim",
  name: "KAFIM",
  ownerId: DUENO_KAFIM,
};

export const CAFE_DE_ALTURA: NamedSupplyStore = {
  id: "cafe-de-altura",
  name: "Café de Altura",
  ownerId: "dueno-cafe",
};

export const PANADERIA_DE_LA_ESQUINA: NamedSupplyStore = {
  id: "panaderia-de-la-esquina",
  name: "Panadería de la esquina",
  ownerId: null,
};

export const ALL_STORES: NamedSupplyStore[] = [
  HAZLO_SANO,
  KAFIM,
  CAFE_DE_ALTURA,
  PANADERIA_DE_LA_ESQUINA,
];

/** Una relación en la que `retailer` le pidió surtido a `supplier`, en el estado dado. */
export function relationshipBetween(
  supplier: NamedSupplyStore,
  retailer: NamedSupplyStore,
  status: StoredSupplyRelationship["status"],
  initiatedBy: StoredSupplyRelationship["initiatedBy"] = "retailer",
): StoredSupplyRelationship {
  return {
    id: `relacion-${supplier.id}-${retailer.id}`,
    supplierId: supplier.id,
    retailerId: retailer.id,
    status,
    initiatedBy,
    requestedBy:
      initiatedBy === "retailer" ? retailer.ownerId : supplier.ownerId,
    decidedBy:
      status === "pending"
        ? null
        : initiatedBy === "retailer"
          ? supplier.ownerId
          : retailer.ownerId,
  };
}
