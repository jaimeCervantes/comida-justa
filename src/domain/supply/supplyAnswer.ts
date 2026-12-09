import type { SupplyStore } from "./supplyRequest";
import type { SupplyRelationshipStatus, SupplySide } from "./vocabulary";

/** Una relación entera: entre qué tiendas, en qué estado y qué lado la empezó. */
export interface SupplyRelationship {
  id: string;
  supplierId: string;
  retailerId: string;
  status: SupplyRelationshipStatus;
  initiatedBy: SupplySide;
}

export type SupplyAnswerRejection =
  /** Quien contesta no tiene tienda: no hay de parte de quién contestar. */
  | "no-store"
  /** No existe, o es entre otras tiendas: a quien no le toca no se le dice que existe. */
  | "request-not-found"
  /** La empezó su propia tienda. Contesta siempre el otro lado. */
  | "own-request"
  /** Ya no está pendiente. */
  | "already-answered";

export type SupplyAnswerDecision =
  | { ok: true }
  | { ok: false; reason: SupplyAnswerRejection };

export interface SupplyAnswerContext {
  /** La tienda de quien contesta. */
  answerer: SupplyStore | null;
  relationship: SupplyRelationship | null;
}

/** De qué lado de la relación está la tienda, si es de alguno. */
function sideOf(
  store: SupplyStore,
  relationship: SupplyRelationship,
): SupplySide | null {
  if (store.id === relationship.supplierId) return "supplier";
  if (store.id === relationship.retailerId) return "retailer";

  return null;
}

/**
 * Si una tienda puede contestar una solicitud de surtido.
 *
 * Contesta el lado que no la empezó, y solo mientras está pendiente: si la pidió el punto de venta
 * contesta el proveedor, y si la ofreció el proveedor contesta el punto de venta. Así nadie se
 * acepta solo y nadie aparece como proveedor de una tienda que no lo eligió.
 *
 * Es la única regla. Las solicitudes por contestar que ve cada tienda se filtran con esta misma
 * función, así que la pantalla no puede ofrecer algo que el servidor vaya a rechazar.
 */
export function decideSupplyAnswer({
  answerer,
  relationship,
}: SupplyAnswerContext): SupplyAnswerDecision {
  if (!answerer) return { ok: false, reason: "no-store" };
  if (!relationship) return { ok: false, reason: "request-not-found" };

  const side = sideOf(answerer, relationship);

  if (!side) return { ok: false, reason: "request-not-found" };
  if (side === relationship.initiatedBy)
    return { ok: false, reason: "own-request" };
  if (relationship.status !== "pending") {
    return { ok: false, reason: "already-answered" };
  }

  return { ok: true };
}
