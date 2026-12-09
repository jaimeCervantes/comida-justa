import type {
  NamedSupplyStore,
  SupplierEntry,
  SupplyRelationshipRepository,
} from "~/domain/supply/ports";
import { decideSupplyRequest } from "~/domain/supply/supplyRequest";

export interface SuppliersView {
  /** Las tiendas a las que les pidió surtido, con el estado de cada relación. */
  suppliers: SupplierEntry[];
  /** Las tiendas a las que les puede pedir surtido ahora mismo. */
  candidates: NamedSupplyStore[];
}

/**
 * Lo que ve la tienda en sus proveedores: a quién le pidió y a quién le puede pedir.
 *
 * Las candidatas salen de la misma regla que decide la solicitud (`decideSupplyRequest`), así que
 * la lista nunca ofrece una tienda que el servidor vaya a rechazar.
 */
export default class ViewSuppliersUseCase {
  constructor(private readonly supply: SupplyRelationshipRepository) {}

  /** `null` si la cuenta no tiene tienda. */
  async execute(userId: string): Promise<SuppliersView | null> {
    const retailer = await this.supply.findStoreOwnedBy(userId);

    if (!retailer) return null;

    const [suppliers, stores] = await Promise.all([
      this.supply.listSuppliersOf(retailer.id),
      this.supply.listStores(),
    ]);
    const relationshipWith = new Map(
      suppliers.map((entry) => [
        entry.supplier.id,
        { id: entry.relationshipId, status: entry.status },
      ]),
    );

    const candidates = stores.filter(
      (store) =>
        decideSupplyRequest({
          requester: retailer,
          counterpart: store,
          existing: relationshipWith.get(store.id) ?? null,
        }).ok,
    );

    return { suppliers, candidates };
  }
}
