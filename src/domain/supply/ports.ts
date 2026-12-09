import type { SupplyRelationship } from "./supplyAnswer";
import type { ExistingSupplyRelationship, SupplyStore } from "./supplyRequest";
import type {
  SupplyAnswer,
  SupplyRelationshipStatus,
  SupplySide,
} from "./vocabulary";

/** Una tienda con nombre, para enseñarla en una lista. */
export interface NamedSupplyStore extends SupplyStore {
  name: string;
}

/** Un proveedor de una tienda, con el estado de su relación. */
export interface SupplierEntry {
  relationshipId: string;
  supplier: NamedSupplyStore;
  status: SupplyRelationshipStatus;
}

/** Un punto de venta de una tienda, con el estado de su relación y qué lado la empezó. */
export interface RetailerEntry {
  relationshipId: string;
  retailer: NamedSupplyStore;
  status: SupplyRelationshipStatus;
  initiatedBy: SupplySide;
}

export interface SupplyPair {
  supplierId: string;
  retailerId: string;
}

/** Lo que se escribe al mandar una solicitud, nueva o reabierta. */
export interface SupplyRequestWrite extends SupplyPair {
  initiatedBy: SupplySide;
  /** La cuenta dueña del lado que la manda. */
  requestedBy: string;
}

/** Lo que se escribe al contestar una solicitud. */
export interface SupplyAnswerWrite {
  status: SupplyAnswer;
  /** La cuenta dueña del lado que contesta. */
  decidedBy: string;
}

export interface SupplyRelationshipRepository {
  findStoreOwnedBy(userId: string): Promise<SupplyStore | null>;
  /** `null` también cuando el id ni siquiera tiene forma de id. */
  findStore(storeId: string): Promise<SupplyStore | null>;
  findRelationship(
    pair: SupplyPair,
  ): Promise<ExistingSupplyRelationship | null>;
  /**
   * `false` si otra solicitud entre las dos tiendas se escribió primero: el `UNIQUE` de la base
   * gana sobre la lectura que se hizo antes.
   */
  createRequest(request: SupplyRequestWrite): Promise<boolean>;
  /** `false` si la relación ya no estaba rechazada cuando se fue a reabrir. */
  reopenRequest(
    relationshipId: string,
    request: SupplyRequestWrite,
  ): Promise<boolean>;
  /** `null` también cuando el id ni siquiera tiene forma de id. */
  findRelationshipById(
    relationshipId: string,
  ): Promise<SupplyRelationship | null>;
  /**
   * `false` si la solicitud ya no es la que se leyó —se contestó, o se volvió a mandar desde el
   * otro lado— cuando se fue a escribir la respuesta.
   */
  answerRequest(
    relationship: Pick<SupplyRelationship, "id" | "initiatedBy">,
    answer: SupplyAnswerWrite,
  ): Promise<boolean>;
  listSuppliersOf(retailerId: string): Promise<SupplierEntry[]>;
  listRetailersOf(supplierId: string): Promise<RetailerEntry[]>;
  listStores(): Promise<NamedSupplyStore[]>;
}
