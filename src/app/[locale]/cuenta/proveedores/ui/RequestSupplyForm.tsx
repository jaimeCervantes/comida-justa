"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { MdStorefront } from "react-icons/md";
import { Button } from "~/presentation/design_system/buttons/Button";
import { Alert } from "~/presentation/design_system/feedback/Alert";
import { Select } from "~/presentation/design_system/forms/Select";
import { type RequestSupplyState, requestSupply } from "../actions";
import { REJECTION_MESSAGE_KEY } from "./supplyMessageKeys";

export interface SupplyCandidate {
  id: string;
  name: string;
}

/**
 * «Pedir surtido»: una lista de tiendas y un botón.
 *
 * La lista ya viene filtrada por la misma regla que aplica el servidor, así que solo trae tiendas a
 * las que de verdad se les puede pedir. Los avisos van fuera de la lista a propósito: al pedirle a
 * la última candidata la lista se vacía, y el «listo» tiene que seguir a la vista.
 */
export default function RequestSupplyForm({
  candidates,
}: {
  candidates: readonly SupplyCandidate[];
}) {
  const t = useTranslations("supply");
  const [state, action, pending] = useActionState<RequestSupplyState, FormData>(
    requestSupply,
    {},
  );

  return (
    <div className="flex flex-col gap-4">
      {state.sent ? (
        <Alert
          tone="success"
          label={t("successLabel")}
          data-testid="supply-request-sent"
        >
          {t("requestSent")}
        </Alert>
      ) : null}

      {state.rejection ? (
        <Alert
          tone="error"
          label={t("errorLabel")}
          data-testid="supply-request-error"
        >
          {t(REJECTION_MESSAGE_KEY[state.rejection])}
        </Alert>
      ) : null}

      {candidates.length === 0 ? (
        <p data-testid="supply-no-candidates" className="text-text-support">
          {t("requestNoCandidates")}
        </p>
      ) : (
        <form
          action={action}
          aria-label={t("requestHeading")}
          data-testid="supply-request-form"
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
        >
          <Select
            required
            name="supplierId"
            defaultValue=""
            label={t("requestStoreLabel")}
            data-testid="supply-request-store"
            containerClassName="sm:flex-1"
          >
            <option value="" disabled>
              {t("requestStorePlaceholder")}
            </option>
            {candidates.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </Select>

          <Button
            type="submit"
            color="green"
            disabled={pending}
            isLoading={pending}
            startIcon={<MdStorefront aria-hidden="true" />}
            data-testid="supply-request-submit"
          >
            {t("requestSubmit")}
          </Button>
        </form>
      )}
    </div>
  );
}
