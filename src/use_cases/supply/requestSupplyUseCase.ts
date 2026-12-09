import type {
  SupplyRelationshipRepository,
  SupplyRequestWrite,
} from "~/domain/supply/ports";
import {
  decideSupplyRequest,
  type SupplyRequestRejection,
} from "~/domain/supply/supplyRequest";

export interface RequestSupplyCommand {
  /** Quien tiene la sesión. La solicitud va siempre a nombre de su tienda. */
  userId: string;
  /** La tienda a la que se le pide surtido, tal como llegó del formulario. */
  supplierId: string;
}

export type RequestSupplyResult =
  | { ok: true }
  | { ok: false; reason: SupplyRequestRejection };

/**
 * La tienda de quien tiene la sesión le pide a otra que la surta.
 *
 * Crea la relación en `pending`, empezada por el lado `retailer`, o reabre la que la otra tienda
 * rechazó. Todo lo que no procede vuelve como un motivo y no escribe nada.
 */
export default class RequestSupplyUseCase {
  constructor(private readonly supply: SupplyRelationshipRepository) {}

  async execute({
    userId,
    supplierId,
  }: RequestSupplyCommand): Promise<RequestSupplyResult> {
    const retailer = await this.supply.findStoreOwnedBy(userId);
    const supplier = supplierId
      ? await this.supply.findStore(supplierId)
      : null;
    const existing =
      retailer && supplier
        ? await this.supply.findRelationship({
            supplierId: supplier.id,
            retailerId: retailer.id,
          })
        : null;

    const decision = decideSupplyRequest({
      requester: retailer,
      counterpart: supplier,
      existing,
    });

    if (!decision.ok) return decision;
    // No ocurre —la regla ya exigió las dos tiendas—; está para que TypeScript lo sepa.
    if (!retailer || !supplier) return { ok: false, reason: "no-store" };

    const request: SupplyRequestWrite = {
      supplierId: supplier.id,
      retailerId: retailer.id,
      initiatedBy: "retailer",
      requestedBy: userId,
    };

    const written =
      decision.action === "create"
        ? await this.supply.createRequest(request)
        : await this.supply.reopenRequest(decision.relationshipId, request);

    /* Entre la lectura y la escritura otra solicitud entre las dos se adelantó —un doble clic, o
       la otra tienda ofreciendo a la vez—: lo que hay ahora es una solicitud pendiente. */
    if (!written) return { ok: false, reason: "already-pending" };

    return { ok: true };
  }
}
