"use server";

// ↑ Primera sentencia del archivo, no cosmético: debajo de un import deja de ser directiva.

import { getLocale } from "next-intl/server";
import type { SupplyRequestRejection } from "~/domain/supply/supplyRequest";
import { revalidateLocalizedPath } from "~/i18n/revalidateLocalizedPath";
import { resolveLocale } from "~/i18n/routing";
import { readViewerId } from "~/infra/auth/readViewerId";
import { redirectToSignIn } from "~/infra/auth/redirectToSignIn";
import { createSupplyRelationshipRepository } from "~/infra/dataAccess/supply/factory";
import RequestSupplyUseCase from "~/use_cases/supply/requestSupplyUseCase";

export interface RequestSupplyState {
  sent?: boolean;
  rejection?: SupplyRequestRejection;
}

/**
 * La tienda de quien tiene la sesión le pide surtido a la que eligió.
 *
 * Del formulario solo llega **a quién**: la tienda que pide se resuelve de la sesión, así que nadie
 * puede mandar una solicitud a nombre de otra tienda. Lo que no procede vuelve como motivo; un
 * fallo de la base sube a `cuenta/error.tsx`, porque reintentar el formulario no lo arregla.
 *
 * **Se revalida también al rechazar.** La lista se filtra con la misma regla que el servidor, así
 * que un rechazo solo ocurre cuando lo que se veía ya era viejo —la tienda se borró, o la otra se
 * adelantó—: el aviso y la lista tienen que contar lo mismo.
 */
export async function requestSupply(
  _previous: RequestSupplyState,
  formData: FormData,
): Promise<RequestSupplyState> {
  const userId = await readViewerId();

  if (!userId) {
    redirectToSignIn(resolveLocale(await getLocale()), "/cuenta/proveedores");
  }

  const result = await new RequestSupplyUseCase(
    createSupplyRelationshipRepository(),
  ).execute({
    userId,
    supplierId: String(formData.get("supplierId") ?? ""),
  });

  revalidateLocalizedPath("/cuenta/proveedores");

  return result.ok ? { sent: true } : { rejection: result.reason };
}
