import type { SupplyRelationshipRepository } from "~/domain/supply/ports";
import {
  decideSupplyAnswer,
  type SupplyAnswerRejection,
} from "~/domain/supply/supplyAnswer";
import type { SupplyStore } from "~/domain/supply/supplyRequest";
import { isSupplyAnswer, type SupplyAnswer } from "~/domain/supply/vocabulary";

export interface AnswerSupplyCommand {
  /** Quien tiene la sesión. Contesta siempre a nombre de su tienda. */
  userId: string;
  /** La solicitud que contesta, tal como llegó del formulario. */
  relationshipId: string;
  /** La respuesta, tal como llegó del formulario. */
  answer: string;
}

export type AnswerSupplyRejection =
  | SupplyAnswerRejection
  /** Ni `accepted` ni `rejected`: solo llega con un envío forzado. */
  | "unknown-answer";

export type AnswerSupplyResult =
  | { ok: true; answer: SupplyAnswer }
  | { ok: false; reason: AnswerSupplyRejection };

/**
 * La tienda de quien tiene la sesión contesta una solicitud de surtido: la acepta o no.
 *
 * Contesta el lado que no la empezó (`decideSupplyAnswer`). Todo lo que no procede vuelve como un
 * motivo y no escribe nada.
 */
export default class AnswerSupplyUseCase {
  constructor(private readonly supply: SupplyRelationshipRepository) {}

  async execute({
    userId,
    relationshipId,
    answer,
  }: AnswerSupplyCommand): Promise<AnswerSupplyResult> {
    if (!isSupplyAnswer(answer)) return { ok: false, reason: "unknown-answer" };

    const answerer = await this.supply.findStoreOwnedBy(userId);
    const relationship =
      answerer && relationshipId
        ? await this.supply.findRelationshipById(relationshipId)
        : null;

    const decision = decideSupplyAnswer({ answerer, relationship });

    if (!decision.ok) return decision;
    // No ocurre —la regla ya exigió la relación—; está para que TypeScript lo sepa.
    if (!relationship) return { ok: false, reason: "request-not-found" };

    const written = await this.supply.answerRequest(relationship, {
      status: answer,
      decidedBy: userId,
    });

    if (!written) return this.whyItWasLost(answerer, relationship.id);

    return { ok: true, answer };
  }

  /**
   * Entre la lectura y la escritura alguien se adelantó: un doble clic, una tienda que se borró, o
   * la otra tienda que la volvió a mandar desde su lado. Se vuelve a leer para decir cuál, con la
   * misma regla, en vez de contar todo como «ya se contestó».
   */
  private async whyItWasLost(
    answerer: SupplyStore | null,
    relationshipId: string,
  ): Promise<AnswerSupplyResult> {
    const now = await this.supply.findRelationshipById(relationshipId);
    const decision = decideSupplyAnswer({ answerer, relationship: now });

    // Si la regla dijera que sí, la escritura no habría perdido: se cuenta como ya contestada.
    return decision.ok ? { ok: false, reason: "already-answered" } : decision;
  }
}
