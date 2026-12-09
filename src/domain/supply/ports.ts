import type { ExistingSupplyRelationship, SupplyStore } from "./supplyRequest";
import type { SupplyRelationshipStatus, SupplySide } from "./vocabulary";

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
  listSuppliersOf(retailerId: string): Promise<SupplierEntry[]>;
  listStores(): Promise<NamedSupplyStore[]>;
}
