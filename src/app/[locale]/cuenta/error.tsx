"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "~/presentation/design_system/buttons/Button";
import { Heading } from "~/presentation/design_system/typography/Heading";

/**
 * Lo que se ve cuando una página de la cuenta falla por algo que no es culpa de quien la usa: la
 * base no contesta, una consulta truena.
 *
 * **Existe porque el repo no tenía ninguno.** Varias acciones de `/cuenta` dicen que un fallo de
 * infraestructura «sube al `error.tsx`», y no había a dónde subir: lo que se veía era la pantalla
 * genérica de Next, en inglés y sin forma de volver. Cubre todas las páginas bajo `/cuenta`
 * —inventario, agenda, proveedores— y las acciones que se disparan desde ellas.
 *
 * Los rechazos esperados (un motivo del dominio) **no** llegan aquí: vuelven al formulario con su
 * frase. Esto es solo para lo que reintentar puede arreglar.
 */
export default function AccountError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("account");

  // En producción el mensaje viene vacío; el `digest` es lo que se busca en el registro del servidor.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      data-testid="account-error"
      className="mx-auto flex max-w-xl flex-col items-start gap-4 py-12"
    >
      <Heading level={1}>{t("errorHeading")}</Heading>
      <p className="text-text-support">{t("errorBody")}</p>
      <Button type="button" color="green" onClick={reset}>
        {t("errorRetry")}
      </Button>
    </main>
  );
}
