import type { SupplyRelationshipStatus } from "./vocabulary";

/** Una tienda vista desde el surtido: quién es y si tiene a alguien que conteste por ella. */
export interface SupplyStore {
  id: string;
  ownerId: string | null;
}

/** La relación que ya existe entre las dos tiendas, en el sentido que se está pidiendo. */
export interface ExistingSupplyRelationship {
  id: string;
  status: SupplyRelationshipStatus;
}

export type SupplyRequestRejection =
  /** Quien pide no tiene tienda: no hay a quién surtirle. */
  | "no-store"
  /** La otra tienda no existe; la lista pudo quedar vieja. */
  | "store-not-found"
  /** Una tienda no se surte sola. También lo prohíbe la base. */
  | "own-store"
  /** La otra tienda no tiene dueño: nadie contestaría. */
  | "no-owner"
  /** Ya hay una solicitud entre las dos, la empezara quien la empezara. */
  | "already-pending"
  /** Ya la surte: no se pide dos veces. */
  | "already-supplying";

export type SupplyRequestDecision =
  | { ok: true; action: "create" }
  /** Una solicitud rechazada se vuelve a mandar sobre la misma fila. */
  | { ok: true; action: "reopen"; relationshipId: string }
  | { ok: false; reason: SupplyRequestRejection };

export interface SupplyRequest {
  /** La tienda de quien manda la solicitud. */
  requester: SupplyStore | null;
  /** La tienda que tendría que contestarla. */
  counterpart: SupplyStore | null;
  existing: ExistingSupplyRelationship | null;
}

/**
 * Si una tienda le puede mandar una solicitud de surtido a otra, y qué hacer con ella.
 *
 * No depende de qué lado la manda: el punto de venta pide surtido y el proveedor ofrece surtir, y
 * las dos son la misma solicitud vista desde lados distintos. Quien llama decide cuál es el
 * proveedor y cuál el punto de venta, y con eso busca `existing`.
 *
 * Es la única regla. La lista de tiendas a las que se puede pedir se filtra con esta misma función,
 * así que la pantalla no puede ofrecer algo que el servidor vaya a rechazar.
 */
export function decideSupplyRequest({
  requester,
  counterpart,
  existing,
}: SupplyRequest): SupplyRequestDecision {
  if (!requester) return { ok: false, reason: "no-store" };
  if (!counterpart) return { ok: false, reason: "store-not-found" };
  if (counterpart.id === requester.id)
    return { ok: false, reason: "own-store" };
  if (!counterpart.ownerId) return { ok: false, reason: "no-owner" };
  if (existing?.status === "pending") {
    return { ok: false, reason: "already-pending" };
  }
  if (existing?.status === "accepted") {
    return { ok: false, reason: "already-supplying" };
  }
  if (existing?.status === "rejected") {
    return { ok: true, action: "reopen", relationshipId: existing.id };
  }

  return { ok: true, action: "create" };
}
