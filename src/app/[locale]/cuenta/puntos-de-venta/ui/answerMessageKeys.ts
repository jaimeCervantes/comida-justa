import type { SupplyAnswer } from "~/domain/supply/vocabulary";
import type { AnswerSupplyRejection } from "~/use_cases/supply/answerSupplyUseCase";

/**
 * La clave del catálogo `supply` de cada respuesta y de cada motivo para no aceptarla.
 *
 * Un mapa y no una clave compuesta en tiempo de ejecución, como en `proveedores/ui/`: cada clave se
 * encuentra con grep, y un motivo sin su frase es un error de `pnpm typecheck`.
 */
export const ANSWERED_MESSAGE_KEY = {
  accepted: "answeredAccepted",
  rejected: "answeredRejected",
} as const satisfies Record<SupplyAnswer, string>;

export const ANSWER_REJECTION_MESSAGE_KEY = {
  "no-store": "answerRejectionNoStore",
  "request-not-found": "answerRejectionNotFound",
  "own-request": "answerRejectionOwnRequest",
  "already-answered": "answerRejectionAlreadyAnswered",
  "unknown-answer": "answerRejectionUnknownAnswer",
} as const satisfies Record<AnswerSupplyRejection, string>;
