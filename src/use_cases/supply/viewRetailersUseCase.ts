import type {
  RetailerEntry,
  SupplyRelationshipRepository,
} from "~/domain/supply/ports";
import { decideSupplyAnswer } from "~/domain/supply/supplyAnswer";

export interface RetailersView {
  /** Las solicitudes que le toca contestar a esta tienda. */
  requests: RetailerEntry[];
  /** Las tiendas a las que surte. */
  retailers: RetailerEntry[];
}

/**
 * Lo que ve el proveedor en sus puntos de venta: qué le toca contestar y a quién surte ya.
 *
 * Las solicitudes salen de la misma regla que decide la respuesta (`decideSupplyAnswer`), así que
 * la lista nunca ofrece contestar algo que el servidor vaya a rechazar. Las no aceptadas no salen:
 * no queda nada que hacer con ellas desde aquí.
 */
export default class ViewRetailersUseCase {
  constructor(private readonly supply: SupplyRelationshipRepository) {}

  /** `null` si la cuenta no tiene tienda. */
  async execute(userId: string): Promise<RetailersView | null> {
    const supplier = await this.supply.findStoreOwnedBy(userId);

    if (!supplier) return null;

    const entries = await this.supply.listRetailersOf(supplier.id);

    const requests = entries.filter(
      (entry) =>
        decideSupplyAnswer({
          answerer: supplier,
          relationship: {
            id: entry.relationshipId,
            supplierId: supplier.id,
            retailerId: entry.retailer.id,
            status: entry.status,
            initiatedBy: entry.initiatedBy,
          },
        }).ok,
    );

    return {
      requests,
      retailers: entries.filter((entry) => entry.status === "accepted"),
    };
  }
}
