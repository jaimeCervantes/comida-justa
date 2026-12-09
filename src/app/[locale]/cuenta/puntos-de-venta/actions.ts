"use server";

// ↑ Primera sentencia del archivo, no cosmético: debajo de un import deja de ser directiva.

import { getLocale } from "next-intl/server";
import type { SupplyAnswer } from "~/domain/supply/vocabulary";
import { revalidateLocalizedPath } from "~/i18n/revalidateLocalizedPath";
import { resolveLocale } from "~/i18n/routing";
import { readViewerId } from "~/infra/auth/readViewerId";
import { redirectToSignIn } from "~/infra/auth/redirectToSignIn";
import { createSupplyRelationshipRepository } from "~/infra/dataAccess/supply/factory";
import AnswerSupplyUseCase, {
  type AnswerSupplyRejection,
} from "~/use_cases/supply/answerSupplyUseCase";

export interface AnswerSupplyState {
  answered?: SupplyAnswer;
  rejection?: AnswerSupplyRejection;
}

/**
 * La tienda de quien tiene la sesión contesta una solicitud de surtido.
 *
 * Del formulario solo llegan **cuál** y **qué**: la tienda que contesta se resuelve de la sesión,
 * así que nadie contesta a nombre de otra. Lo que no procede vuelve como motivo; un fallo de la
 * base sube a `cuenta/error.tsx`, porque reintentar el botón no lo arregla.
 *
 * Se revalida también al rechazar, por lo mismo que en `proveedores/actions.ts`: un rechazo solo
 * ocurre cuando lo que se veía ya era viejo, y el aviso y la lista tienen que contar lo mismo.
 */
export async function answerSupply(
  _previous: AnswerSupplyState,
  formData: FormData,
): Promise<AnswerSupplyState> {
  const userId = await readViewerId();

  if (!userId) {
    redirectToSignIn(
      resolveLocale(await getLocale()),
      "/cuenta/puntos-de-venta",
    );
  }

  const result = await new AnswerSupplyUseCase(
    createSupplyRelationshipRepository(),
  ).execute({
    userId,
    relationshipId: String(formData.get("relationshipId") ?? ""),
    answer: String(formData.get("answer") ?? ""),
  });

  revalidateLocalizedPath("/cuenta/puntos-de-venta");

  return result.ok ? { answered: result.answer } : { rejection: result.reason };
}
