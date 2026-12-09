import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { RetailerEntry } from "~/domain/supply/ports";
import { resolveLocale } from "~/i18n/routing";
import { readViewerId } from "~/infra/auth/readViewerId";
import { redirectToSignIn } from "~/infra/auth/redirectToSignIn";
import { createSupplyRelationshipRepository } from "~/infra/dataAccess/supply/factory";
import { Heading } from "~/presentation/design_system/typography/Heading";
import ViewRetailersUseCase from "~/use_cases/supply/viewRetailersUseCase";
import AccountCard from "../ui/AccountCard";
import AccountSection from "../ui/AccountSection";
import RequestInbox from "./ui/RequestInbox";
import RetailerList from "./ui/RetailerList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("supply");

  return {
    title: t("retailersHeading"),
    description: t("retailersMetaDescription"),
    // Privada: depende de la sesión y no hay nada que indexar.
    robots: { index: false, follow: false },
  };
}

/** Lo que el cliente necesita de cada renglón: el id para contestar y el nombre para leerlo. */
function toRow({ relationshipId, retailer }: RetailerEntry) {
  return { relationshipId, storeName: retailer.name };
}

/**
 * Los puntos de venta de la tienda: las solicitudes que le toca contestar y las tiendas que surte.
 *
 * Slice 2 de `docs/features/commerce/033-2026-12-02-entregas-en-consignacion.md`: la otra mitad de
 * `/cuenta/proveedores`. Lo que se contesta aquí es lo que la tienda que pidió ve allá.
 */
export default async function PuntosDeVentaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  setRequestLocale(locale);
  const t = await getTranslations("supply");

  const userId = await readViewerId();

  if (!userId) redirectToSignIn(locale, "/cuenta/puntos-de-venta");

  const view = await new ViewRetailersUseCase(
    createSupplyRelationshipRepository(),
  ).execute(userId);

  // Sin tienda no hay qué surtir: la misma respuesta que dan los proveedores, el inventario y la agenda.
  if (!view) {
    return (
      <AccountSection active="retailers">
        <Heading level={1} className="mb-2">
          {t("retailersHeading")}
        </Heading>
        <p data-testid="retailers-needs-store">{t("retailersNeedsStore")}</p>
      </AccountSection>
    );
  }

  return (
    <AccountSection active="retailers">
      <div className="flex flex-col gap-6">
        <header>
          <Heading level={1} className="mb-2">
            {t("retailersHeading")}
          </Heading>
          <p className="max-w-3xl text-text-support">{t("retailersIntro")}</p>
        </header>

        <AccountCard title={t("requestsHeading")} testId="supply-requests">
          <RequestInbox requests={view.requests.map(toRow)} />
        </AccountCard>

        <AccountCard title={t("retailersListHeading")} testId="retailers">
          <RetailerList retailers={view.retailers.map(toRow)} />
        </AccountCard>
      </div>
    </AccountSection>
  );
}
