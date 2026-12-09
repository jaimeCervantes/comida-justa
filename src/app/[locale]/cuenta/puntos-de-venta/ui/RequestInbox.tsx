"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import type { SupplyAnswer } from "~/domain/supply/vocabulary";
import { Button } from "~/presentation/design_system/buttons/Button";
import { Alert } from "~/presentation/design_system/feedback/Alert";
import { type AnswerSupplyState, answerSupply } from "../actions";
import {
  ANSWER_REJECTION_MESSAGE_KEY,
  ANSWERED_MESSAGE_KEY,
} from "./answerMessageKeys";

export interface PendingRequest {
  relationshipId: string;
  storeName: string;
}

/**
 * Las solicitudes que le toca contestar a la tienda, cada una con «Aceptar» y «No aceptar».
 *
 * Un solo estado para toda la lista, y los avisos fuera de ella: al contestar, el renglón se va de
 * la lista, y el «listo» tiene que seguir a la vista. Mientras una respuesta viaja, ningún botón
 * responde, para que un segundo clic no mande otra.
 */
export default function RequestInbox({
  requests,
}: {
  requests: readonly PendingRequest[];
}) {
  const t = useTranslations("supply");
  const [state, action, pending] = useActionState<AnswerSupplyState, FormData>(
    answerSupply,
    {},
  );

  function answerButton(request: PendingRequest, answer: SupplyAnswer) {
    const accepts = answer === "accepted";

    return (
      <form action={action}>
        <input
          type="hidden"
          name="relationshipId"
          value={request.relationshipId}
        />
        <input type="hidden" name="answer" value={answer} />
        <Button
          type="submit"
          size="sm"
          color={accepts ? "green" : "default"}
          disabled={pending}
          aria-label={t(accepts ? "answerAcceptLabel" : "answerRejectLabel", {
            store: request.storeName,
          })}
          data-testid={
            accepts ? "supply-answer-accept" : "supply-answer-reject"
          }
        >
          {t(accepts ? "answerAccept" : "answerReject")}
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {state.answered ? (
        <Alert
          tone="success"
          label={t("successLabel")}
          data-testid="supply-answer-sent"
        >
          {t(ANSWERED_MESSAGE_KEY[state.answered])}
        </Alert>
      ) : null}

      {state.rejection ? (
        <Alert
          tone="error"
          label={t("errorLabel")}
          data-testid="supply-answer-error"
        >
          {t(ANSWER_REJECTION_MESSAGE_KEY[state.rejection])}
        </Alert>
      ) : null}

      {requests.length === 0 ? (
        <p data-testid="supply-requests-empty" className="text-text-support">
          {t("requestsEmpty")}
        </p>
      ) : (
        <ul
          aria-label={t("requestsHeading")}
          data-testid="supply-request-list"
          className="m-0 flex list-none flex-col gap-3 p-0"
        >
          {requests.map((request) => (
            <li
              key={request.relationshipId}
              data-testid="supply-request-row"
              className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-separator bg-surface-elevation-2 p-3"
            >
              <p className="m-0">
                <span className="font-semibold text-text-base">
                  {request.storeName}
                </span>{" "}
                <span className="text-text-support">{t("requestAsksYou")}</span>
              </p>
              <div className="flex gap-2">
                {answerButton(request, "accepted")}
                {answerButton(request, "rejected")}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
